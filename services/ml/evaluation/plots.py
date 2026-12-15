"""Standalone held-out evaluation figures; always label data provenance."""

from pathlib import Path
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np


def evaluation_plots(results, actual, predictions, selected, source, destination):
    destination = Path(destination)
    destination.mkdir(parents=True, exist_ok=True)
    plt.rcParams.update(
        {
            "font.family": "DejaVu Sans",
            "font.size": 10,
            "axes.spines.top": False,
            "axes.spines.right": False,
            "figure.facecolor": "#f5f7fc",
            "axes.facecolor": "#f5f7fc",
            "savefig.dpi": 180,
        }
    )
    names = list(results)
    positions = np.arange(len(names))
    figure, axes = plt.subplots(1, 2, figsize=(12, 4.5), layout="constrained")
    for axis, metric in zip(axes, ["mae", "rmse"]):
        values = [results[name]["test"][metric] for name in names]
        axis.barh(
            positions,
            values,
            color=[
                "#8995ab"
                if name == "capacity_baseline"
                else "#6446c8"
                if name == selected
                else "#b2a0d9"
                for name in names
            ],
        )
        axis.set_yticks(positions, [name.replace("_", " ").title() for name in names])
        axis.invert_yaxis()
        axis.set_xlabel(f"Test {metric.upper()} (minutes; lower is better)")
        for index, value in enumerate(values):
            axis.text(value + 0.2, index, f"{value:.2f}", va="center")
        axis.margins(x=0.2)
    figure.suptitle(
        f"{source.upper()} held-out comparison — not operational accuracy",
        weight="bold",
    )
    for extension in ["png", "svg"]:
        figure.savefig(destination / f"model-comparison.{extension}")
    plt.close(figure)
    values = predictions[selected]
    figure, axes = plt.subplots(1, 2, figsize=(11, 4.6), layout="constrained")
    sample = np.linspace(0, len(actual) - 1, min(1500, len(actual)), dtype=int)
    axes[0].scatter(
        np.asarray(actual)[sample],
        values[sample],
        s=9,
        alpha=0.25,
        color="#6446c8",
        rasterized=True,
    )
    maximum = max(float(np.max(actual)), float(np.max(values)))
    axes[0].plot(
        [0, maximum], [0, maximum], "--", color="#8995ab", label="Perfect estimate"
    )
    axes[0].set(
        xlabel="Actual wait (minutes)",
        ylabel="Predicted wait (minutes)",
        title=selected.replace("_", " ").title(),
    )
    axes[0].legend(frameon=False)
    axes[1].hist(
        values - np.asarray(actual), bins=45, color="#8c73c9", edgecolor="#f5f7fc"
    )
    axes[1].axvline(0, linestyle="--", color="#20243b")
    axes[1].set(
        xlabel="Prediction − actual (minutes)",
        ylabel="Held-out observations",
        title="Residual distribution",
    )
    figure.suptitle(
        f"{source.upper()} diagnostics — chronological held-out observations",
        weight="bold",
    )
    for extension in ["png", "svg"]:
        figure.savefig(destination / f"prediction-diagnostics.{extension}")
    plt.close(figure)
