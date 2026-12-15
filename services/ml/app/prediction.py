from math import ceil, isfinite
import numbers

FEATURE_LIMITS = {
    "ahead": (0, 100000),
    "active_counters": (0, 1000),
    "busy_counters": (0, 1000),
    "average_minutes": (0.01, 240),
    "recent_minutes": (0.01, 240),
    "hour": (0, 23),
    "weekday": (0, 6),
    "arrival_rate": (0, 10000),
    "workload": (0, 240000),
}


def validate_features(value):
    if not isinstance(value, dict):
        raise ValueError("Expected a JSON object.")
    for key, (minimum, maximum) in FEATURE_LIMITS.items():
        number = value.get(key)
        if (
            isinstance(number, bool)
            or not isinstance(number, numbers.Real)
            or not isfinite(number)
            or not minimum <= number <= maximum
        ):
            raise ValueError(f"Invalid {key}.")
    if value["busy_counters"] > value["active_counters"]:
        raise ValueError("Busy counters cannot exceed active counters.")
    if (
        not isinstance(value.get("service"), str)
        or not 1 <= len(value["service"]) <= 80
    ):
        raise ValueError("Invalid service.")
    return {key: value[key] for key in [*FEATURE_LIMITS, "service"]}


def baseline(features):
    if features["active_counters"] == 0:
        return None
    return max(
        0,
        ceil(
            (features["ahead"] + features["busy_counters"] * 0.5)
            / features["active_counters"]
            * features["average_minutes"]
        ),
    )
