"""Purged chronological evaluation. Only arrival-time features enter fitted pipelines."""

from pathlib import Path
import argparse
import hashlib
import json
import sys
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from training.simulate import FEATURES

ROOT = Path(__file__).resolve().parents[1]
PROTOCOL = "arrival-purged-chronological-v2"


def prepare_data(data):
    required = {"joined_at", "called_at", "wait_minutes", "source", *FEATURES}
    if not required.issubset(data.columns):
        raise ValueError(
            "Missing training timestamps, provenance, target or arrival-time features."
        )
    sources = set(data.source.dropna().unique())
    if (
        len(sources) != 1
        or not sources.issubset({"synthetic", "observed"})
        or data.source.isna().any()
    ):
        raise ValueError(
            "Provenance must be uniformly synthetic or observed; mixed sources are rejected."
        )
    data = data.copy()
    for key in ["joined_at", "called_at"]:
        data[key] = pd.to_datetime(data[key], utc=True, format="mixed", errors="raise")
    numeric = [feature for feature in FEATURES if feature != "service"] + [
        "wait_minutes"
    ]
    for key in numeric:
        data[key] = pd.to_numeric(data[key], errors="raise")
    if (
        not np.isfinite(data[numeric].to_numpy()).all()
        or (data[numeric] < 0).any().any()
    ):
        raise ValueError("Training values must be finite and nonnegative.")
    actual_wait = (data.called_at - data.joined_at).dt.total_seconds() / 60
    if (data.called_at < data.joined_at).any() or not np.allclose(
        data.wait_minutes, actual_wait, atol=1e-3
    ):
        raise ValueError("Targets must equal the causal joined-to-called interval.")
    if (
        data.service.isna().any()
        or (data.service.astype(str).str.len() == 0).any()
        or (data.busy_counters > data.active_counters).any()
    ):
        raise ValueError("Invalid service or capacity features.")
    for key, maximum in [("hour", 23), ("weekday", 6)]:
        if (data[key] > maximum).any() or (data[key] % 1 != 0).any():
            raise ValueError("Invalid local calendar features.")
    return data.sort_values("joined_at").loc[lambda frame: frame.active_counters > 0]


def baseline(frame):
    count = np.maximum(1, frame["active_counters"].to_numpy())
    return np.ceil(
        (frame["ahead"].to_numpy() + frame["busy_counters"].to_numpy() * 0.5)
        / count
        * frame["average_minutes"].to_numpy()
    )


def metrics(actual, predicted):
    return {
        "mae": float(mean_absolute_error(actual, predicted)),
        "rmse": float(np.sqrt(mean_squared_error(actual, predicted))),
        "r2": float(r2_score(actual, predicted)),
    }


def train(path=None, output=None):
    data_path = Path(path or ROOT / "data/processed/synthetic.csv")
    data = prepare_data(pd.read_csv(data_path))
    if len(data) < 200:
        raise ValueError("At least 200 chronological called observations are required.")
    train_end = data.iloc[int(len(data) * 0.7)]["joined_at"]
    test_start = data.iloc[int(len(data) * 0.85)]["joined_at"]
    train_set = data[(data.joined_at < train_end) & (data.called_at < train_end)]
    validation = data[
        (data.joined_at >= train_end)
        & (data.joined_at < test_start)
        & (data.called_at < test_start)
    ]
    test_set = data[data.joined_at >= test_start]
    if min(len(train_set), len(validation), len(test_set)) < 20:
        raise ValueError(
            "Each purged chronological split needs at least 20 observations."
        )
    candidates = {
        "linear_regression": LinearRegression(),
        "random_forest": RandomForestRegressor(
            n_estimators=100,
            max_depth=12,
            min_samples_leaf=5,
            random_state=42,
            n_jobs=2,
        ),
        "gradient_boosting": GradientBoostingRegressor(
            n_estimators=120, max_depth=3, learning_rate=0.06, random_state=42
        ),
    }
    predictions = {"capacity_baseline": baseline(test_set)}
    results = {
        "capacity_baseline": {
            "validation": metrics(validation.wait_minutes, baseline(validation)),
            "test": metrics(test_set.wait_minutes, predictions["capacity_baseline"]),
        }
    }
    pipelines = {}
    for name, model in candidates.items():
        preprocessing = ColumnTransformer(
            [
                (
                    "service",
                    OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                    ["service"],
                ),
                (
                    "numeric",
                    "passthrough",
                    [feature for feature in FEATURES if feature != "service"],
                ),
            ]
        )
        pipeline = Pipeline([("features", preprocessing), ("model", model)])
        pipeline.fit(train_set[FEATURES], train_set.wait_minutes)
        predictions[name] = np.clip(pipeline.predict(test_set[FEATURES]), 0, 1440)
        results[name] = {
            "validation": metrics(
                validation.wait_minutes,
                np.clip(pipeline.predict(validation[FEATURES]), 0, 1440),
            ),
            "test": metrics(test_set.wait_minutes, predictions[name]),
        }
        pipelines[name] = pipeline
    selected = min(results, key=lambda name: results[name]["validation"]["mae"])
    eligible = (
        selected != "capacity_baseline"
        and results[selected]["test"]["mae"]
        <= results["capacity_baseline"]["test"]["mae"]
    )
    source = str(data.source.iloc[0])
    data_hash = hashlib.sha256(data_path.read_bytes()).hexdigest()
    configuration = {
        "protocol": PROTOCOL,
        "features": FEATURES,
        "parameters": {name: model.get_params() for name, model in candidates.items()},
    }
    configuration_hash = hashlib.sha256(
        json.dumps(configuration, sort_keys=True).encode()
    ).hexdigest()
    version = hashlib.sha256((data_hash + configuration_hash).encode()).hexdigest()[:12]
    metadata = {
        "version": "queueflow-" + version,
        "source": source,
        "selected": selected,
        "eligible": eligible,
        "operationally_validated": False,
        "features": FEATURES,
        "protocol": PROTOCOL,
        "dataset_sha256": data_hash,
        "configuration_sha256": configuration_hash,
        "rows": {
            "train": len(train_set),
            "validation": len(validation),
            "test": len(test_set),
            "purged": len(data) - len(train_set) - len(validation) - len(test_set),
        },
        "boundaries": {
            "validation_start": str(train_end),
            "test_start": str(test_start),
        },
        "metrics": results,
        "note": "Synthetic experiments never establish operational accuracy. Real-data activation requires independent validation.",
    }
    destination = Path(output or ROOT / "models")
    destination.mkdir(parents=True, exist_ok=True)
    if eligible:
        joblib.dump(pipelines[selected], destination / "wait-time.joblib")
    (destination / "metadata.json").write_text(json.dumps(metadata, indent=2))
    if output is None:
        report = ROOT.parent.parent / "docs/machine-learning/evaluation.json"
        report.parent.mkdir(parents=True, exist_ok=True)
        report.write_text(json.dumps(metadata, indent=2))
        from evaluation.plots import evaluation_plots

        evaluation_plots(
            results,
            test_set.wait_minutes.to_numpy(),
            predictions,
            selected,
            source,
            report.parent / "figures",
        )
    print(
        json.dumps(
            {
                "selected": selected,
                "source": source,
                "eligible": eligible,
                "test": results[selected]["test"],
                "baseline_test": results["capacity_baseline"]["test"],
            },
            indent=2,
        )
    )
    return metadata


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data")
    parser.add_argument("--output")
    args = parser.parse_args()
    train(args.data, args.output)
