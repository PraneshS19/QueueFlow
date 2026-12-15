import sys
from pathlib import Path
import joblib
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from training.simulate import simulate, FEATURES
from training.train import train


def test_training_pipeline_and_artifact(tmp_path, monkeypatch):
    # Full business-week variation exercises the trained serving path; a
    # three-day cohort legitimately selected the baseline and skipped coverage.
    frame, _ = simulate(days=60, seed=42)
    dataset = tmp_path / "data.csv"
    frame.to_csv(dataset, index=False)
    metadata = train(dataset, tmp_path / "models")
    assert metadata["source"] == "synthetic"
    assert (
        len(metadata["dataset_sha256"]) == len(metadata["configuration_sha256"]) == 64
    )
    assert not {"called_at", "wait_minutes"}.intersection(metadata["features"])
    assert metadata["rows"]["train"] > metadata["rows"]["test"] > 0
    assert all(np.isfinite(m["test"]["mae"]) for m in metadata["metrics"].values())
    assert metadata["eligible"], (
        "This deterministic fixture must exercise trained inference."
    )
    pipeline = joblib.load(tmp_path / "models/wait-time.joblib")
    assert np.isfinite(pipeline.predict(frame[FEATURES].head())).all()
    import app as service

    monkeypatch.setattr(service, "model", pipeline)
    monkeypatch.setattr(service, "metadata", metadata)
    monkeypatch.setenv("ML_INTERNAL_KEY", "test-internal-key-32-characters-long")
    features = frame.loc[frame.active_counters > 0, FEATURES].iloc[0].to_dict()
    response = service.app.test_client().post(
        "/predict",
        json=features,
        headers={"X-Internal-Key": "test-internal-key-32-characters-long"},
    )
    assert response.status_code == 200
    assert response.json["source"] == "synthetic"
    assert response.json["version"] == metadata["version"]
    assert (
        np.isfinite(response.json["minutes"]) and 0 <= response.json["minutes"] <= 1440
    )
