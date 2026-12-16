"""Reproduce final research figures without activating or modifying serving models."""

from pathlib import Path
import sys, json, hashlib
import numpy as np
import pandas as pd
import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "services/ml"))
from training.train import prepare_data, metrics
from training.simulate import FEATURES


def generate():
    ml = ROOT / "services/ml"
    out = ROOT / "docs/machine-learning/final-figures"
    out.mkdir(parents=True, exist_ok=True)
    metadata = json.loads((ml / "models/metadata.json").read_text())
    path = ml / "data/processed/synthetic.csv"
    if hashlib.sha256(path.read_bytes()).hexdigest() != metadata["dataset_sha256"]:
        raise ValueError("Dataset does not match model metadata")
    frame = prepare_data(pd.read_csv(path))
    test = frame[frame.joined_at >= pd.Timestamp(metadata["boundaries"]["test_start"])]
    model = joblib.load(ml / "models/wait-time.joblib")
    actual = test.wait_minutes.to_numpy()
    pred = np.clip(model.predict(test[FEATURES]), 0, 1440)
    plt.rcParams.update(
        {
            "font.family": "DejaVu Sans",
            "font.size": 11,
            "figure.facecolor": "#f5f7fc",
            "axes.facecolor": "#f5f7fc",
            "axes.spines.top": False,
            "axes.spines.right": False,
            "savefig.dpi": 200,
        }
    )

    def save(fig, name):
        fig.suptitle(
            "SYNTHETIC RESEARCH — NOT OPERATIONAL ACCURACY",
            fontsize=11,
            fontweight="bold",
        )
        fig.tight_layout(rect=(0, 0, 1, 0.94))
        for ext in ["png", "svg"]:
            p = out / (name + "." + ext)
            fig.savefig(p)
            if ext == "svg":
                p.write_text(
                    "\n".join(line.rstrip() for line in p.read_text().splitlines())
                    + "\n"
                )
        plt.close(fig)

    names = list(metadata["metrics"])
    labels = [n.replace("_", " ").title() for n in names]
    for metric, label in [
        ("mae", "MAE (minutes; lower is better)"),
        ("rmse", "RMSE (minutes; lower is better)"),
        ("r2", "R² (higher is better)"),
    ]:
        fig, ax = plt.subplots(figsize=(9, 5))
        vals = [metadata["metrics"][n]["test"][metric] for n in names]
        bars = ax.barh(
            labels,
            vals,
            color=[
                "#6446c8" if n == metadata["selected"] else "#91a9ca" for n in names
            ],
        )
        ax.bar_label(bars, fmt="%.3f", padding=4)
        ax.set_xlabel(label)
        ax.invert_yaxis()
        ax.margins(x=0.18)
        save(fig, "model-" + metric)
    fig, ax = plt.subplots(figsize=(7, 6))
    density = LinearSegmentedColormap.from_list(
        "queueflow_density", ["#b8a7e6", "#6446c8", "#34256e"]
    )
    cells = ax.hexbin(actual, pred, gridsize=45, mincnt=1, bins="log", cmap=density)
    fig.colorbar(cells, ax=ax, label="Held-out observations per cell (log scale)")
    limit = max(actual.max(), pred.max())
    ax.plot([0, limit], [0, limit], "--", color="#535e77")
    ax.set(
        xlabel="Observed simulated wait (minutes)", ylabel="Predicted wait (minutes)"
    )
    save(fig, "actual-versus-predicted")
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.hist(pred - actual, bins=60, color="#9b86c6")
    ax.axvline(0, color="#20243b", linestyle="--")
    ax.set(xlabel="Predicted − actual wait (minutes)", ylabel="Held-out observations")
    save(fig, "residual-distribution")
    importance = model.named_steps["model"].feature_importances_
    features = model.named_steps["features"].get_feature_names_out()
    order = np.argsort(importance)[-14:]
    fig, ax = plt.subplots(figsize=(10, 6))
    ax.barh(features[order], importance[order], color="#6446c8")
    ax.set_xlabel("Impurity-based importance (predictive, not causal)")
    save(fig, "feature-importance")
    fig, ax = plt.subplots(figsize=(8, 5))
    cells = ax.hexbin(
        test.ahead, actual, gridsize=40, mincnt=1, bins="log", cmap=density
    )
    fig.colorbar(cells, ax=ax, label="Held-out observations per cell (log scale)")
    ax.set(
        xlabel="Waiting customers ahead at arrival",
        ylabel="Actual simulated wait (minutes)",
    )
    save(fig, "queue-length-wait")
    fig, ax = plt.subplots(figsize=(8, 5))
    groups = [
        test[test.active_counters == n].wait_minutes.to_numpy()
        for n in sorted(test.active_counters.unique())
    ]
    ax.boxplot(
        groups,
        tick_labels=[str(n) for n in sorted(test.active_counters.unique())],
        showfliers=False,
    )
    ax.set(xlabel="Open counters at arrival", ylabel="Actual simulated wait (minutes)")
    save(fig, "counter-availability-wait")
    arrivals = pd.read_csv(ml / "data/processed/synthetic-arrivals.csv")
    arrivals["joined_at"] = pd.to_datetime(arrivals.joined_at, utc=True)
    arrivals["date"] = arrivals.joined_at.dt.strftime("%Y-%m-%d")
    arrivals["hour"] = arrivals.joined_at.dt.hour
    fig, ax = plt.subplots(figsize=(9, 5))
    counts = arrivals.groupby("hour").size().reindex(range(24), fill_value=0)
    ax.bar(counts.index, counts.values, color="#91a9ca")
    ax.set(
        xlabel="Arrival hour (UTC, simulator clock)",
        ylabel="Synthetic arrivals across all simulated dates",
        xticks=range(0, 24, 2),
    )
    save(fig, "hourly-arrivals")
    dates = sorted(arrivals.date.unique())
    grid = pd.MultiIndex.from_product([dates, range(24)], names=["date", "hour"])
    counts = (
        arrivals.groupby(["date", "hour"])
        .size()
        .reindex(grid, fill_value=0)
        .rename("actual")
        .reset_index()
    )
    counts["weekday"] = pd.to_datetime(counts.date).dt.weekday
    cutoff = dates[int(len(dates) * 0.8)]
    train = counts[counts.date < cutoff]
    future = counts[counts.date >= cutoff].copy()
    means = train.groupby(["weekday", "hour"]).actual.mean()
    future["predicted"] = [
        means.get((r.weekday, r.hour), 0) for r in future.itertuples()
    ]
    hourly = future.groupby("hour")[["actual", "predicted"]].mean()
    fig, ax = plt.subplots(figsize=(10, 5))
    ax.plot(hourly.index, hourly.actual, label="Held-out actual")
    ax.plot(
        hourly.index, hourly.predicted, label="Seasonal mean forecast", color="#6446c8"
    )
    ax.legend()
    ax.set(xlabel="Hour (UTC)", ylabel="Mean arrivals per held-out activity day")
    save(fig, "peak-hour-forecast")
    result = {
        "source": "synthetic",
        "version": metadata["version"],
        "heldOutRows": len(test),
        "selected_model": metrics(actual, pred),
        "full24HourForecast": metrics(future.actual, future.predicted),
        "forecastTestStart": cutoff,
        "note": "Full 24-hour activity-day grid differs from the legacy nonzero-cell forecast report. No real operational accuracy or staffing guarantee.",
    }
    (out / "results.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))
    return result


if __name__ == "__main__":
    generate()
