"""Evaluate a weekday/hour seasonal average on later synthetic arrival dates."""

from pathlib import Path
import json
import pandas as pd
import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error

ROOT = Path(__file__).resolve().parents[1]
frame = pd.read_csv(ROOT / "data/processed/synthetic-arrivals.csv")
frame["joined_at"] = pd.to_datetime(frame.joined_at, utc=True, format="mixed")
frame["date"] = frame.joined_at.dt.date
frame["hour"] = frame.joined_at.dt.hour
counts = frame.groupby(["date", "hour"]).size().rename("arrivals").reset_index()
counts["weekday"] = pd.to_datetime(counts.date).dt.weekday
dates = sorted(counts.date.unique())
cutoff = dates[int(len(dates) * 0.8)]
training = counts[counts.date < cutoff]
testing = counts[counts.date >= cutoff]
means = training.groupby(["weekday", "hour"]).arrivals.mean()
predictions = np.array(
    [
        means.get((r.weekday, r.hour), training.arrivals.mean())
        for r in testing.itertuples()
    ]
)
report = {
    "source": "synthetic",
    "method": "weekday_hour_historical_average",
    "split": "chronological 80/20 by date",
    "test_start": str(cutoff),
    "test_intervals": len(testing),
    "mae": float(mean_absolute_error(testing.arrivals, predictions)),
    "rmse": float(np.sqrt(mean_squared_error(testing.arrivals, predictions))),
    "note": "Synthetic future-count evaluation, not real operational accuracy.",
}
destination = ROOT.parent.parent / "docs/machine-learning/forecast-evaluation.json"
destination.write_text(json.dumps(report, indent=2))
print(json.dumps(report, indent=2))
