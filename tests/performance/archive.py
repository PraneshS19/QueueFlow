"""Keep a local copy of the latest isolated run before starting another series."""

import argparse
import json
import re
import shutil
from pathlib import Path


def archive(series):
    if not re.fullmatch(r"[a-z0-9_-]+", series):
        raise ValueError("Use a simple local series name")
    base = Path(".performance")
    manifest = base / "isolated-runs.json"
    cases = json.loads(manifest.read_text(encoding="utf-8"))
    destination = base / series
    destination.mkdir()
    for case in cases:
        level = int(case["customers"])
        for name in (
            f"isolated-{level}.json",
            f"resources-{level}.json",
            f"staff-{level}.json",
            f"api-profile-{level}.log",
        ):
            source = base / name
            if source.exists():
                shutil.copy2(source, destination / name)
    shutil.copy2(manifest, destination / manifest.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("series")
    archive(parser.parse_args().series)
