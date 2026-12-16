import subprocess, json, time, os, threading, uuid
from pathlib import Path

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
image = (
    "grafana/k6@sha256:3d8e5c7f1d53ec59408c2ffbd9943602a0985ffcbd4a2430ec00f3ffca89796e"
)
results = []


def sample(count, stopped):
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
                "queueflow_performance",
                "-At",
                "-c",
                "SELECT count(*) FILTER (WHERE state='active'),count(*) FROM pg_stat_activity WHERE datname='queueflow_performance';",
            ],
            capture_output=True,
            text=True,
        )
        rows.append(
            {
                "timestamp": time.time(),
                "containers": [
                    json.loads(x)
                    for x in stats.stdout.splitlines()
                    if x.startswith("{")
                ],
                "databaseActiveAndTotal": q.stdout.strip(),
            }
        )
        stopped.wait(1)
    Path(f".performance/resources-{count}.json").write_text(
        json.dumps(rows, indent=2) + "\n"
    )


for count in [10, 50, 100, 250]:
    run_id = uuid.uuid4().hex[:8]
    subprocess.run(
        base + ["restart", "api"],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    subprocess.run(
        base + ["up", "-d", "--wait", "api"],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    stafflog = open(f".verification/staff-{count}.log", "w")
    worker = subprocess.Popen(
        ["node", "tests/performance/staff.mjs", "worker"],
        stdout=stafflog,
        stderr=stafflog,
        env={**os.environ, "LOAD_WORKER_DURATION_MS": "40000", "CUSTOMERS": str(count)},
    )
    command = [
        "docker",
        "run",
        "--rm",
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
    sampler = threading.Thread(target=sample, args=(count, stopped))
    sampler.start()
    start = time.monotonic()
    with open(f".verification/k6-isolated-{count}.log", "w") as log:
        completed = subprocess.run(command, stdout=log, stderr=log)
    stopped.set()
    sampler.join()
    worker.wait(timeout=120)
    stafflog.close()
    results.append(
        {
            "customers": count,
            "exitCode": completed.returncode,
            "durationSeconds": round(time.monotonic() - start, 3),
            "independentRateWindow": True,
        }
    )
    print(json.dumps(results[-1]), flush=True)
Path(".performance/isolated-runs.json").write_text(json.dumps(results, indent=2) + "\n")

raise SystemExit(1 if any(r["exitCode"] != 0 for r in results) else 0)
