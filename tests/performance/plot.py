"""Render the paired burst comparison from aggregate benchmark evidence."""

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt


def plot():
    directory = Path("docs/performance")
    data = json.loads(
        (directory / "optimisation-results.json").read_text(encoding="utf-8")
    )
    fig, axes = plt.subplots(1, 3, figsize=(13, 4.8))
    for axis, (metric, title, target) in zip(
        axes,
        [
            ("http_req_duration", "Customer HTTP", 1000),
            ("passive_socket_delivery_ms", "Passive socket delivery", 2000),
            ("socket_delivery_ms", "Customer socket handler", 2000),
        ],
    ):
        for series, label, color in [
            ("before1", "Unchanged application", "#647897"),
            ("after4", "Optimised application", "#6446c8"),
        ]:
            cases = data[series]
            levels = [case["customers"] for case in cases]
            axis.plot(
                levels,
                [case["clientMetrics"][metric]["p(95)"] for case in cases],
                marker="o",
                linewidth=2,
                color=color,
                label=label,
            )
            failed = [case for case in cases if case["exitCode"] != 0]
            if failed:
                axis.scatter(
                    [case["customers"] for case in failed],
                    [case["clientMetrics"][metric]["p(95)"] for case in failed],
                    marker="x",
                    s=140,
                    linewidths=2,
                    color="#b4233a",
                    zorder=4,
                    label="Workload failed",
                )
        axis.axhline(target, color="#b4233a", linestyle="--", label="Proposed target")
        axis.set_title(title)
        axis.set_xticks(levels)
        axis.set_yscale("log")
        axis.set_xlabel("Concurrent customer VUs")
        axis.grid(axis="y", alpha=0.25)
    axes[0].set_ylabel("P95 (milliseconds, log scale)")
    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="lower center", ncol=4, frameon=False)
    fig.suptitle("QueueFlow paired local burst benchmark")
    fig.tight_layout(rect=(0, 0.08, 1, 0.94))
    for extension in ("png", "svg"):
        path = directory / f"optimisation-latency.{extension}"
        fig.savefig(path, dpi=180, facecolor="#f5f7fc")
        if extension == "svg":
            path.write_text(
                "\n".join(
                    line.rstrip()
                    for line in path.read_text(encoding="utf-8").splitlines()
                )
                + "\n",
                encoding="utf-8",
            )


if __name__ == "__main__":
    plot()
