"""Offline-only evaluation; never updates registry, serving metadata or estimates."""

from pathlib import Path
import argparse, json, hashlib, sys
import joblib
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from training.train import prepare_data, baseline
from training.simulate import FEATURES


def metrics(actual, predicted):
    actual = np.asarray(actual, dtype=float)
    predicted = np.asarray(predicted, dtype=float)
    denominator = float(np.sum((actual - actual.mean()) ** 2))
    return {
        "mae": float(np.mean(np.abs(actual - predicted))),
        "rmse": float(np.sqrt(np.mean((actual - predicted) ** 2))),
        "r2": float(1 - np.sum((actual - predicted) ** 2) / denominator)
        if len(actual) > 1 and denominator > 0
        else None,
    }


def evaluate(data_path, model_path, destination, developed_through):
    raw = pd.read_csv(data_path)
    if "source" not in raw:
        raise ValueError("Missing observed provenance")
    if raw.source.isna().any() or set(raw.source.unique()) != {"observed"}:
        raise ValueError(
            "Shadow evaluation requires observed provenance, not synthetic results"
        )
    data = prepare_data(raw)
    cutoff = pd.Timestamp(developed_through)
    if cutoff.tzinfo is None:
        raise ValueError("Development cutoff must include timezone")
    if (data.joined_at <= cutoff).any():
        raise ValueError(
            "Evaluation must follow the entire frozen model-development period"
        )
    if len(data) < 20:
        raise ValueError("At least 20 valid observed called tickets required")
    # Model artifact must come from a trusted operator, never a public upload.
    model = joblib.load(model_path)
    predicted = np.clip(model.predict(data[FEATURES]), 0, 1440)
    target = data.wait_minutes.to_numpy()
    capacity = baseline(data)
    report = {
        "mode": "offline_only",
        "developed_through": str(cutoff),
        "source": "observed",
        "rows": len(data),
        "dataset_sha256": hashlib.sha256(Path(data_path).read_bytes()).hexdigest(),
        "artifact_sha256": hashlib.sha256(Path(model_path).read_bytes()).hexdigest(),
        "baseline": metrics(target, capacity),
        "candidate": metrics(target, predicted),
        "by_service": {},
        "note": "Observational joining-to-first-call evaluation only. No registry activation or customer-facing change. Cancellations excluded; remaining-time estimates require separate validation.",
    }
    for service in sorted(data.service.unique()):
        mask = (data.service == service).to_numpy()
        report["by_service"][str(service)] = {
            "rows": int(mask.sum()),
            "baseline": metrics(target[mask], capacity[mask]),
            "candidate": metrics(target[mask], predicted[mask]),
        }
    Path(destination).parent.mkdir(parents=True, exist_ok=True)
    Path(destination).write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
    return report


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--data", required=True)
    p.add_argument("--model", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--developed-through", required=True)
    a = p.parse_args()
    result = evaluate(a.data, a.model, a.output, a.developed_through)
    print(json.dumps({"rows": result["rows"], "mode": result["mode"]}))
