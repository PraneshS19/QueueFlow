"""Internal-only inference. Synthetic models require an explicit opt-in."""

import json
import pickle
import os
from pathlib import Path
from secrets import compare_digest
import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request
from app.prediction import baseline, validate_features

app = Flask(__name__)
# A bounded 90-day × 24-hour forecast exceeds the former 32 KB body limit.
app.config["MAX_CONTENT_LENGTH"] = 256 * 1024
ROOT = Path(__file__).resolve().parents[1]
metadata = {}
model = None
try:
    metadata = json.loads((ROOT / "models/metadata.json").read_text())
    if metadata.get("eligible") and (
        metadata.get("operationally_validated")
        or os.environ.get("ML_ALLOW_SYNTHETIC") == "true"
    ):
        model = joblib.load(ROOT / "models/wait-time.joblib")
except (
    OSError,
    ValueError,
    KeyError,
    EOFError,
    pickle.UnpicklingError,
    ImportError,
    TypeError,
):
    metadata = {}
    model = None


@app.before_request
def authorise():
    if request.path == "/health":
        return None
    expected = os.environ.get("ML_INTERNAL_KEY", "")
    supplied = request.headers.get("X-Internal-Key", "")
    if not expected or not compare_digest(expected, supplied):
        return jsonify(error="Internal access required."), 401


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": model is not None}


@app.get("/model-info")
def model_info():
    return {**metadata, "active": model is not None}


@app.post("/predict")
def predict():
    try:
        features = validate_features(request.get_json(silent=True))
    except ValueError as error:
        return jsonify(error=str(error)), 400
    estimate = baseline(features)
    if estimate is None:
        return {
            "minutes": None,
            "source": "unavailable",
            "reason": "No active counters.",
        }
    if model is None:
        return {"minutes": estimate, "source": "baseline", "version": None}
    try:
        value = float(model.predict(pd.DataFrame([features]))[0])
        if not np.isfinite(value):
            raise ValueError("Nonfinite prediction")
        return {
            "minutes": round(max(0, min(value, 1440)), 1),
            "source": metadata.get("source", "unknown"),
            "version": metadata.get("version"),
        }
    except (ValueError, KeyError, TypeError):
        return {"minutes": estimate, "source": "baseline", "version": None}


@app.post("/forecast")
def forecast():
    value = request.get_json(silent=True)
    if not isinstance(value, dict) or not isinstance(value.get("observations"), list):
        return jsonify(error="Expected observations array."), 400
    rows = value["observations"]
    if len(rows) > 20000:
        return jsonify(error="Too many intervals."), 400
    try:
        frame = pd.DataFrame(rows)
        if not rows:
            return {"status": "insufficient_data", "forecast": []}
        if not {"date", "hour", "arrivals"}.issubset(frame.columns):
            raise ValueError("Missing interval fields.")
        frame["date"] = pd.to_datetime(frame["date"], utc=True, errors="raise")
        if frame.date.max() - frame.date.min() < pd.Timedelta(days=27):
            return {"status": "insufficient_data", "forecast": []}
        for key, low, high in [("hour", 0, 23), ("arrivals", 0, 100000)]:
            frame[key] = pd.to_numeric(frame[key], errors="raise")
            if (
                not np.isfinite(frame[key]).all()
                or not frame[key].between(low, high).all()
            ):
                raise ValueError("Invalid interval value.")
        frame["weekday"] = frame.date.dt.weekday
        grouped = (
            frame.groupby(["weekday", "hour"])
            .arrivals.agg(["mean", "count"])
            .reset_index()
        )
        result = [
            {
                "weekday": int(r.weekday),
                "hour": int(r.hour),
                "arrivals": round(float(r["mean"]), 1),
            }
            for _, r in grouped.iterrows()
            if r["count"] >= 4
        ]
        return {
            "status": "ready" if result else "insufficient_data",
            "source": "seasonal_historical_average",
            "forecast": result,
        }
    except (ValueError, TypeError, KeyError, OverflowError):
        return jsonify(error="Invalid observations."), 400
