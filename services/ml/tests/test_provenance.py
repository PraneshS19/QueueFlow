import sys
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from training.simulate import simulate
from training.train import prepare_data


@pytest.fixture(scope="module")
def frame():
    return simulate(days=1, seed=42)[0]


def test_mixed_provenance_is_rejected(frame):
    invalid = frame.copy()
    invalid.loc[0, "source"] = "observed"
    with pytest.raises(ValueError, match="Provenance"):
        prepare_data(invalid)


def test_future_or_corrupted_targets_are_rejected(frame):
    invalid = frame.copy()
    invalid.loc[0, "wait_minutes"] += 10
    with pytest.raises(ValueError, match="causal"):
        prepare_data(invalid)


def test_nonfinite_features_are_rejected(frame):
    invalid = frame.copy()
    invalid.loc[0, "workload"] = float("inf")
    with pytest.raises(ValueError, match="finite"):
        prepare_data(invalid)


def test_capacity_and_calendar_features_are_validated(frame):
    invalid = frame.copy()
    invalid.loc[0, "busy_counters"] = 999
    with pytest.raises(ValueError, match="capacity"):
        prepare_data(invalid)
    invalid = frame.copy()
    invalid.loc[0, "hour"] = 24
    with pytest.raises(ValueError, match="calendar"):
        prepare_data(invalid)
