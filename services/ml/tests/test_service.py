import os
import sys
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ["ML_INTERNAL_KEY"] = "test-internal-key-32-characters-long"
from app import app
from app.prediction import baseline, validate_features
from training.simulate import simulate
from training.train import metrics


@pytest.fixture
def client():
    app.config["TESTING"] = True
    return app.test_client()


def features():
    return {
        "ahead": 8,
        "active_counters": 2,
        "busy_counters": 2,
        "average_minutes": 5,
        "recent_minutes": 5,
        "service": "fees",
        "hour": 10,
        "weekday": 1,
        "arrival_rate": 0.2,
        "workload": 5,
    }


def headers():
    return {"X-Internal-Key": os.environ["ML_INTERNAL_KEY"]}


def test_capacity():
    assert baseline(features()) == 23
    value = features()
    value["active_counters"] = 0
    assert baseline(value) is None


def test_validation():
    value = features()
    value["ahead"] = float("nan")
    with pytest.raises(ValueError):
        validate_features(value)
    value = features()
    value["busy_counters"] = 3
    with pytest.raises(ValueError):
        validate_features(value)


def test_internal_access(client):
    assert client.post("/predict", json=features()).status_code == 401


def test_predict_bounds_and_fallback(client):
    response = client.post("/predict", json=features(), headers=headers())
    assert response.status_code == 200 and response.json["minutes"] >= 0
    assert response.json["source"] == "baseline"


def test_zero_counters(client):
    value = features()
    value["active_counters"] = 0
    value["busy_counters"] = 0
    assert (
        client.post("/predict", json=value, headers=headers()).json["minutes"] is None
    )


def test_forecast_insufficient(client):
    assert (
        client.post("/forecast", json={"observations": []}, headers=headers()).json[
            "status"
        ]
        == "insufficient_data"
    )


def test_forecast_seasonality(client):
    import pandas as pd

    rows = [
        {"date": str(d.date()), "hour": 10, "arrivals": 12}
        for d in pd.date_range("2026-01-01", periods=35)
    ]
    result = client.post(
        "/forecast", json={"observations": rows}, headers=headers()
    ).json
    assert result["status"] == "ready" and all(
        row["arrivals"] == 12 for row in result["forecast"]
    )


def test_simulation_repeatable_and_causal():
    first, arrivals = simulate(days=2, seed=2)
    second, _ = simulate(days=2, seed=2)
    assert first.equals(second) and len(arrivals) >= len(first) > 0
    assert (first.called_at >= first.joined_at).all() and (
        first.wait_minutes >= 0
    ).all()
    assert set(first.source) == {"synthetic"}


def test_evaluation_metrics():
    score = metrics([1, 2, 3], [1, 2, 3])
    assert score == {"mae": 0.0, "rmse": 0.0, "r2": 1.0}


def test_full_day_forecast_includes_evening_activity_and_fits_payload_limit(client):
    import pandas as pd

    rows = [
        {"date": str(day.date()), "hour": hour, "arrivals": 42 if hour == 18 else 0}
        for day in pd.date_range("2026-01-01", periods=90)
        for hour in range(24)
    ]
    response = client.post("/forecast", json={"observations": rows}, headers=headers())
    assert response.status_code == 200 and response.json["status"] == "ready"
    assert len(response.json["forecast"]) == 168
    assert all(
        row["arrivals"] == 42 for row in response.json["forecast"] if row["hour"] == 18
    )
