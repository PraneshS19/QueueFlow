import subprocess, json, time, os, threading, uuid, re
from pathlib import Path
from datetime import datetime, timezone

base = [
    "docker",
    "compose",
    "-p",
    "queueflow-performance",
    "--env-file",
    ".performance/.env",
    "-f",
    "compose.yaml",
    "-f",
    "compose.performance.yaml",
]
profile = os.environ.get("QF_LOAD_PROFILE") == "1"
soak = os.environ.get("QF_LOAD_SOAK") == "1"
series = os.environ.get("QF_LOAD_SERIES", "")
if series and (not profile or not re.fullmatch(r"[a-z0-9_]{1,16}", series)):
    raise ValueError("A profiling series needs a short database-safe name")
if profile:
    base += ["-f", "tests/performance/compose.profile.yaml"]
image = (
    "grafana/k6@sha256:3d8e5c7f1d53ec59408c2ffbd9943602a0985ffcbd4a2430ec00f3ffca89796e"
)
results = []


def sample(count, stopped, database):
    rows = []
    while not stopped.is_set():
        stats = subprocess.run(
            [
                "docker",
                "stats",
                "--no-stream",
                "--format",
                "{{json .}}",
                "queueflow-performance-api-1",
                "queueflow-performance-postgres-1",
                "queueflow-performance-ml-1",
            ],
            capture_output=True,
            text=True,
        )
        generator = (
            subprocess.run(
                [
                    "docker",
                    "stats",
                    "--no-stream",
                    "--format",
                    "{{json .}}",
                    f"queueflow-k6-{count}",
                ],
                capture_output=True,
                text=True,
            ).stdout
            if profile
            else ""
        )
        q = subprocess.run(
            base
            + [
                "exec",
                "-T",
                "postgres",
                "psql",
                "-U",
                "queueflow",
                "-d",
                database,
                "-At",
                "-c",
                "SELECT count(*) FILTER (WHERE state='active'), count(*), "
                "count(*) FILTER (WHERE wait_event_type='Lock') "
                "FROM pg_stat_activity WHERE datname=current_database();",
            ],
            capture_output=True,
            text=True,
        )
        rows.append(
            {
                "timestamp": time.time(),
                "containers": [
                    json.loads(x)
                    for x in (stats.stdout + generator).splitlines()
                    if x.startswith("{")
                ],
                "databaseActiveAndTotal": q.stdout.strip(),
            }
        )
        stopped.wait(1)
    Path(f".performance/resources-{count}.json").write_text(
        json.dumps(rows, indent=2) + "\n"
    )


for count in map(int, os.environ.get("QF_LOAD_LEVELS", "10,50,100,250").split(",")):
    since = datetime.now(timezone.utc).isoformat(timespec="seconds")
    run_id = uuid.uuid4().hex[:8]
    database = "queueflow_performance"
    if series:
        database = f"qf_perf_{series}_{count}"
        subprocess.run(
            base
            + [
                "exec",
                "-T",
                "postgres",
                "createdb",
                "-U",
                "queueflow",
                "--template=qf_perf_fixture",
                database,
            ],
            check=True,
        )
        os.environ["QF_PROFILE_DATABASE"] = database
    else:
        subprocess.run(base + ["restart", "api"], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(
        base + ["up", "-d", "--wait", "--no-build", "api"],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    stafflog = open(f".verification/staff-{count}.log", "w")
    worker = subprocess.Popen(
        ["node", "tests/performance/staff.mjs", "worker"],
        stdout=stafflog,
        stderr=stafflog,
        env={
            **os.environ,
            "LOAD_WORKER_DURATION_MS": "900000" if soak else "40000",
            "LOAD_WORKER_INTERVAL_MS": "2500" if soak else "1500",
            "CUSTOMERS": str(count),
        },
    )
    command = [
        "docker",
        "run",
        "--rm",
        "--name",
        f"queueflow-k6-{count}",
        "-e",
        f"PROFILE={int(profile)}",
        "-e",
        f"SOAK={int(soak)}",
        "-e",
        "BASE_URL=http://host.docker.internal:8083",
        "-e",
        f"CUSTOMERS={count}",
        "-e",
        f"RUN_ID={run_id}",
        "-v",
        str(Path("tests/performance").resolve()) + ":/tests:ro",
        "-v",
        str(Path(".performance").resolve()) + ":/results",
        image,
        "run",
        f"--summary-export=/results/isolated-{count}.json",
        "/tests/operational.k6.js",
    ]
    stopped = threading.Event()
    sampler = threading.Thread(target=sample, args=(count, stopped, database))
    sampler.start()
    start = time.monotonic()
    with open(f".verification/k6-isolated-{count}.log", "w") as log:
        completed = subprocess.run(command, stdout=log, stderr=log)
    stopped.set()
    sampler.join()
    worker.wait(timeout=120)
    stafflog.close()
    if profile:
        with open(
            f".performance/api-profile-{count}.log", "w", encoding="utf-8"
        ) as log:
            subprocess.run(
                base + ["logs", "--no-color", "--since", since, "api"],
                stdout=log,
                check=True,
            )
    results.append(
        {
            "customers": count,
            "exitCode": completed.returncode or worker.returncode,
            "durationSeconds": round(time.monotonic() - start, 3),
            "independentRateWindow": True,
            "database": database,
        }
    )
    print(json.dumps(results[-1]), flush=True)
Path(".performance/isolated-runs.json").write_text(json.dumps(results, indent=2) + "\n")

raise SystemExit(1 if any(r["exitCode"] != 0 for r in results) else 0)
