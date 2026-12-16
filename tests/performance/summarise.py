"""Export aggregate timing and resource evidence without exporting request logs."""

import json
import math
import re
import sys
from collections import defaultdict
from pathlib import Path

ENDPOINTS = re.compile(
    r"/api/v1/(?:ready|auth/(?:csrf|login)|snapshot|tickets/(?:current|cancel)|"
    r"queues/join|staff/counters/:id/call-next|staff/tokens/:id/(?:start|complete))"
)


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def quantiles(values):
    ordered = sorted(values)
    return {
        f"p{p}": round(ordered[math.ceil(len(ordered) * p / 100) - 1], 3)
        for p in (50, 95, 99)
    }


def mib(value):
    number, unit = re.fullmatch(r"([0-9.]+)([a-zA-Z]+)", value).groups()
    multiplier = {"B": 1 / 1048576, "KiB": 1 / 1024, "MiB": 1, "GiB": 1024}
    return round(float(number) * multiplier[unit], 3)


def summarise(folder, run):
    level = run["customers"]
    metrics = load(folder / f"isolated-{level}.json")["metrics"]
    resources = load(folder / f"resources-{level}.json")
    endpoints = defaultdict(list)
    timings = {}
    process = defaultdict(float)
    mutation_responses = 0
    log = folder / f"api-profile-{level}.log"
    if log.exists():
        for line in log.read_text(encoding="utf-8-sig").splitlines():
            if "{" not in line:
                continue
            try:
                item = json.loads(line[line.index("{") :])
            except ValueError:
                continue
            if item.get("benchmarkProfile"):
                for field in (
                    "peakWaiting",
                    "peakBusy",
                    "eventLoopP95Ms",
                    "eventLoopMaxMs",
                    "rssBytes",
                ):
                    process[field] = max(process[field], item[field])
                for key, window in item["timings"].items():
                    total = timings.setdefault(
                        key, {"count": 0, "totalMs": 0, "maxWindowP95Ms": 0}
                    )
                    total["count"] += window["count"]
                    total["totalMs"] += window["totalMs"]
                    total["maxWindowP95Ms"] = max(
                        total["maxWindowP95Ms"], window["p95Ms"]
                    )
            if "responseTime" in item and "req" in item:
                req = item["req"]
                path = re.sub(r"/[0-9a-f-]{20,}", "/:id", req["url"].split("?")[0])
                path = re.sub(r"(/staff/counters/)[^/]+", r"\1:id", path)
                # Export only known route templates, even if unrelated requests appear.
                if not ENDPOINTS.fullmatch(path):
                    continue
                endpoints[f"{req['method']} {path}"].append(item["responseTime"])
                if (
                    req["method"] == "POST"
                    and 200 <= item["res"]["statusCode"] < 300
                    and path.startswith(
                        ("/api/v1/queues/", "/api/v1/tickets/", "/api/v1/staff/")
                    )
                ):
                    mutation_responses += 1

    peaks = {}
    database = []
    for sample in resources:
        for row in sample["containers"]:
            name = row["Name"].removeprefix("queueflow-performance-").removesuffix("-1")
            name = "k6" if name.startswith("queueflow-k6-") else name
            peak = peaks.setdefault(
                name, {"cpuPercent": 0, "memoryMiB": 0, "samples": 0}
            )
            peak["samples"] += 1
            peak["cpuPercent"] = max(
                peak["cpuPercent"], float(row["CPUPerc"].rstrip("%"))
            )
            peak["memoryMiB"] = max(peak["memoryMiB"], mib(row["MemUsage"].split()[0]))
        if sample["databaseActiveAndTotal"]:
            database.append(
                [int(n) for n in sample["databaseActiveAndTotal"].split("|")]
            )

    output = {
        **run,
        "clientMetrics": {
            key: value
            for key, value in metrics.items()
            if key
            in (
                "checks",
                "http_reqs",
                "unexpected_error_rate",
                "http_req_failed",
                "http_req_duration",
                "http_req_duration{expected_response:true}",
                "http_req_blocked",
                "http_req_waiting",
                "http_req_connecting",
                "rate_limited_requests",
                "server_error_requests",
                "socket_delivery_ms",
                "passive_socket_delivery_ms",
                "socket_events",
                "pushed_public_views",
                "ticket_event_to_http_refresh_ms",
                "snapshot_ms",
                "current_ticket_ms",
                "cancel_ms",
                "csrf_ms",
                "join_ms",
                "iterations",
            )
        },
        "serverEndpoints": {
            key: {"count": len(value), **quantiles(value)}
            for key, value in endpoints.items()
        },
        "positiveMutationResponses": mutation_responses,
        "processPeaks": process,
        "timingWindowsCombined": timings,
        "dockerPeaks": peaks,
        "databaseSamplePeaks": [max(series) for series in zip(*database)]
        if database
        else [],
        "staff": load(folder / f"staff-{level}.json"),
    }
    if mutation_responses:
        output["customerHttpPerPositiveMutationResponse"] = round(
            metrics["http_reqs"]["count"] / mutation_responses, 3
        )
    return output


if __name__ == "__main__":
    reports = {}
    for argument in sys.argv[1:]:
        folder = Path(argument)
        reports[folder.name] = [
            summarise(folder, run) for run in load(folder / "isolated-runs.json")
        ]
    print(json.dumps(reports, indent=2))
