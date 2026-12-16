"""Observed-contract fixtures below are artificial test data, never operational evidence."""

import json
from pathlib import Path
import joblib
import pandas as pd
import pytest
from sklearn.dummy import DummyRegressor
from evaluation.shadow import evaluate
from training.simulate import simulate, FEATURES


@pytest.fixture
def inputs(tmp_path):
    frame, _ = simulate(days=1, seed=42)
    frame = frame.head(40).copy()
    frame["source"] = (
        "observed"  # Exercise the export contract, not a provenance claim.
    )
    model = DummyRegressor(strategy="constant", constant=5).fit(
        frame[FEATURES], frame.wait_minutes
    )
    path = tmp_path / "observed-contract.csv"
    frame.to_csv(path, index=False)
    artifact = tmp_path / "fixture.joblib"
    joblib.dump(model, artifact)
    return frame, path, artifact, tmp_path / "report.json"


def test_rejects_synthetic_shadow_data(inputs):
    frame, path, model, out = inputs
    frame["source"] = "synthetic"
    frame.to_csv(path, index=False)
    with pytest.raises(ValueError, match="observed provenance"):
        evaluate(path, model, out, "2025-01-01T00:00:00Z")
    assert not out.exists()
    frame["source"] = "observed"
    frame.loc[frame.index[0], "source"] = None
    frame.to_csv(path, index=False)
    with pytest.raises(ValueError, match="observed provenance"):
        evaluate(path, model, out, "2025-01-01T00:00:00Z")
    assert not out.exists()


def test_rejects_development_overlap(inputs):
    _, path, model, out = inputs
    with pytest.raises(ValueError, match="frozen model-development"):
        evaluate(path, model, out, "2030-01-01T00:00:00Z")
    assert not out.exists()


def test_shadow_report_preserves_artifact_and_handles_small_groups(inputs):
    frame, path, model, out = inputs
    frame.loc[frame.index[0], "service"] = "one-fixture-row"
    frame.to_csv(path, index=False)
    before = model.read_bytes()
    result = evaluate(path, model, out, "2025-01-01T00:00:00Z")
    assert model.read_bytes() == before
    assert result["by_service"]["one-fixture-row"]["candidate"]["r2"] is None
    assert json.loads(out.read_text())["mode"] == "offline_only"


def test_shadow_requires_enough_rows(inputs):
    frame, path, model, out = inputs
    frame.head(10).to_csv(path, index=False)
    with pytest.raises(ValueError, match="At least 20"):
        evaluate(path, model, out, "2025-01-01T00:00:00Z")
