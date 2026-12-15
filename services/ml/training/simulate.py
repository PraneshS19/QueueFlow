"""Seeded discrete-event simulation. Never represents observed operational data."""

from collections import deque
import heapq
from pathlib import Path
import argparse
import numpy as np
import pandas as pd

CATEGORIES = {"admissions": 6.0, "fees": 4.0, "documents": 5.0, "certificates": 3.0}
FEATURES = [
    "ahead",
    "active_counters",
    "busy_counters",
    "average_minutes",
    "recent_minutes",
    "service",
    "hour",
    "weekday",
    "arrival_rate",
    "workload",
]


def simulate(days=60, seed=42):
    rng = np.random.default_rng(seed)
    records, arrivals = [], []
    for day in pd.bdate_range("2026-01-05", periods=days, tz="UTC"):
        for service, average in CATEGORIES.items():
            counters = int(rng.integers(1, 4))
            active = [True] * counters
            busy = [False] * counters
            starts = [0.0] * counters
            waiting, recent, recent_arrivals = deque(), deque(maxlen=20), deque()
            events, serial, customers = [], 0, {}

            def schedule(at, kind, payload):
                nonlocal serial
                serial += 1
                heapq.heappush(events, (at, serial, kind, payload))

            for minute in range(480):
                hour = 9 + minute / 60
                rate = (
                    0.11
                    + 0.29 * np.exp(-(((hour - 11.2) / 1.25) ** 2))
                    + 0.15 * np.exp(-(((hour - 14.2) / 0.8) ** 2))
                ) * counters
                rate *= 1.18 if day.weekday() == 0 else 0.9 if day.weekday() == 4 else 1
                for _ in range(rng.poisson(rate)):
                    schedule(minute + float(rng.uniform()), "arrival", None)
            schedule(180, "pause", 0)
            schedule(215, "resume", 0)

            def dispatch(now):
                for counter in range(counters):
                    if busy[counter] or not active[counter]:
                        continue
                    while waiting and customers[waiting[0]]["cancelled"]:
                        waiting.popleft()
                    if not waiting:
                        continue
                    customer = customers[waiting.popleft()]
                    customer["called"] = True
                    customer["wait_minutes"] = now - customer["arrival_minute"]
                    customer["called_at"] = day + pd.Timedelta(minutes=9 * 60 + now)
                    busy[counter], starts[counter] = True, now
                    no_show = rng.random() < 0.045
                    duration = (
                        0.6
                        if no_show
                        else float(rng.lognormal(np.log(average) - 0.5 * 0.45**2, 0.45))
                    )
                    schedule(now + duration, "done", (counter, duration, no_show))

            while events:
                now, _, kind, payload = heapq.heappop(events)
                if kind == "arrival":
                    while recent_arrivals and recent_arrivals[0] < now - 30:
                        recent_arrivals.popleft()
                    recent_arrivals.append(now)
                    key = len(customers)
                    row = {
                        "source": "synthetic",
                        "joined_at": day + pd.Timedelta(minutes=9 * 60 + now),
                        "arrival_minute": now,
                        "ahead": sum(not customers[k]["cancelled"] for k in waiting),
                        "active_counters": sum(active),
                        "busy_counters": sum(b and a for b, a in zip(busy, active)),
                        "average_minutes": average,
                        "recent_minutes": float(np.mean(recent)) if recent else average,
                        "service": service,
                        "hour": 9 + int(now // 60),
                        "weekday": day.weekday(),
                        "arrival_rate": len(recent_arrivals) / 30,
                        "workload": sum(
                            max(0, average - (now - starts[i]))
                            for i in range(counters)
                            if busy[i] and active[i]
                        ),
                        "cancelled": False,
                        "called": False,
                    }
                    customers[key] = row
                    waiting.append(key)
                    arrivals.append(
                        {
                            "source": "synthetic",
                            "joined_at": row["joined_at"],
                            "service": service,
                        }
                    )
                    if rng.random() < 0.07:
                        schedule(now + float(rng.uniform(5, 35)), "cancel", key)
                elif kind == "done":
                    counter, duration, no_show = payload
                    busy[counter] = False
                    if not no_show:
                        recent.append(duration)
                elif kind == "pause":
                    active[payload] = False
                elif kind == "resume":
                    active[payload] = True
                elif kind == "cancel":
                    if not customers[payload]["called"]:
                        customers[payload]["cancelled"] = True
                dispatch(now)
            records.extend(
                {
                    k: v
                    for k, v in row.items()
                    if k not in ["cancelled", "called", "arrival_minute"]
                }
                for row in customers.values()
                if row["called"]
            )
    return pd.DataFrame(records).sort_values("joined_at").reset_index(
        drop=True
    ), pd.DataFrame(arrivals).sort_values("joined_at")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=60)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    destination = Path(__file__).resolve().parents[1] / "data" / "processed"
    destination.mkdir(parents=True, exist_ok=True)
    data, arrivals = simulate(args.days, args.seed)
    data.to_csv(destination / "synthetic.csv", index=False)
    arrivals.to_csv(destination / "synthetic-arrivals.csv", index=False)
    print(
        f"Generated {len(data)} called observations and {len(arrivals)} arrivals (SYNTHETIC)."
    )
