# Historical amplified-CSRF stress run

This preserved report predates the worker session correction. See [the final client-matched report](performance-report.md) for current results. It is retained to disclose failures and methodological differences.

# Operational load verification

Measured locally on 16 December 2026 (host timezone Asia/Kolkata; Docker logs use UTC). All traffic targeted project-owned loopback services. This is a bounded stress experiment, not a campus capacity certification.

## Environment and workload

Windows, Intel i5-13420H (12 logical CPUs), 16.86 GB host RAM, Node 24.11 and Docker 29.10.1. Docker reported 12 CPUs and a shared 2,057,371,648-byte memory ceiling. Original, review and demonstration services plus builds were present during measurement. This contention is deliberately disclosed; these are not dedicated-host measurements. [Environment](environment.json).

Pinned k6 v2.4.0 image digest is recorded in `tests/performance/run.py`. Each level restarts only its isolated API to reset the in-memory rate window, opens customer Engine.IO/Socket.IO sessions, joins five services, refreshes snapshots and relevant private tickets after coalesced events, cancels visitors, disconnects and reconnects. A separate authenticated administrator issues concurrent operations across five counters. This is multiple desk operations by one actor, not five independent staff identities; independent staff ownership has separate real-browser/integration coverage. Worker iterations last 40 seconds; client sessions schedule 12 seconds then an 8-second reconnection. HTTP delays extend actual duration. Existing benchmark history/backlogs are retained between cases.

The harness models foreground refresh behavior and uses synchronous HTTP inside event callbacks. It does not run 250 React browsers. Handler latency includes generator scheduling/backpressure and is not a pure network delay. Publication timestamps use the same Docker host clock; zero negative samples were observed. HTTP totals below are k6 customer traffic; separate staff requests and resource sampler queries are additional traffic.

## Instrumented final matrix

| Clients | HTTP requests | Mean ms |  P95 ms |  P99 ms | Requests/s | Raw HTTP failure % | Unexpected % | Checks   |
| ------: | ------------: | ------: | ------: | ------: | ---------: | -----------------: | -----------: | -------- |
|      10 |           177 |  108.49 |  527.43 |  664.88 |       8.48 |              9.040 |        0.000 | 50/50    |
|      50 |          2064 |  356.94 |  831.71 | 1313.49 |      81.66 |              1.550 |        0.000 | 250/250  |
|     100 |          2526 |  795.72 | 1899.65 | 2309.62 |      79.28 |              0.990 |        0.000 | 500/500  |
|     250 |          3073 | 1160.09 | 2849.64 | 4049.13 |      51.21 |              8.005 |        7.224 | 743/1022 |

Raw failures include expected 409 conflicts when cancellation races a staff call. Unexpected rates exclude only expected conflicts, not 429s or transport errors. The 250-client final run FAILED its unchanged 100% checks threshold: 219 rate-limited customer HTTP requests and 222 unexpected errors total. WebSocket upgrades were 269/494 successful; reconnect ticket checks 88/139. Three initial snapshots failed. This is a material capacity limitation, not a functional pass. No rate limits were raised.

| Clients | Event mean/P95/P99 ms       | API peak CPU / MiB | PostgreSQL peak CPU / MiB | ML peak CPU / MiB | DB peak active / total* | Staff calls / completions / errors | Samples |
| ------: | --------------------------- | ------------------ | ------------------------- | ----------------- | ----------------------- | ---------------------------------- | ------: |
|      10 | 82.29 / 376.10 / 590.76     | 144.08% / 293.30   | 60.89% / 51.67            | 0.03% / 22.21     | 3 / 11                  | 10 / 15 / 2                        |       7 |
|      50 | 388.66 / 1099.80 / 1287.16  | 121.03% / 194.00   | 55.35% / 48.25            | 4.75% / 21.92     | 4 / 11                  | 28 / 28 / 0                        |       4 |
|     100 | 1054.63 / 2625.50 / 3269.00 | 158.67% / 202.90   | 59.67% / 49.51            | 2.94% / 20.80     | 5 / 11                  | 21 / 21 / 0                        |       4 |
|     250 | 1174.00 / 2820.15 / 3468.83 | 119.00% / 234.50   | 66.16% / 54.64            | 5.05% / 17.52     | 2 / 11                  | 18 / 15 / 8                        |       8 |

*Sampler connection included; PostgreSQL active count is a point-in-time sample, not continuous pool telemetry. The API pool maximum is 10. CPU is Docker percentage (100% is roughly one core); sampled peaks can miss short spikes. Memory excludes unsampled web/k6 containers and is not a whole-stack peak.

## Refetch findings and changes

Global public invalidations caused each customer to refetch private tickets even for unrelated services. The provider now coalesces 200 ms bursts and invalidates a private ticket only for its service. Healthy sockets retain 60-second safety polling; disconnected clients retain 10/15-second recovery polling, with immediate reconnect/online resynchronisation. Public snapshots still refresh globally because all-service availability is visible. Revisions continue to discard duplicate events. Rate limits remain 3,000/IP/minute, 300 established-session/account/minute and 10 guest joins/minute.

An initial unisolated sequential matrix reused the rate window and idempotency IDs, invalidating its higher-level capacity interpretation. Corrected independent windows and unique IDs then passed all four levels without resource instrumentation, but 250-client event handling P95 was 9,876.8 ms. The final instrumented repetition above failed at 250 under contention and higher worker traffic. Differences in worker duration, retained backlog and contention prevent an apples-to-apples latency improvement claim. The historical 3,000-versus-2,200 modeled request comparison also predates this workload and is not a causal benchmark for the new change.

## Recommendations and reproduction

Treat 10–100 as passing only this bounded local workload. Before a campus pilot, run a longer soak with measured attendance, realistic staggered arrival/cancellation, independent staff sessions and shared-NAT distribution on the chosen instance. Establish an acceptable latency/error budget; do not claim current 250-client readiness. Measure handler backlog and public snapshot fanout separately, then consider service subscriptions/aggregation and distributed limits/fanout only when needed. Keep one API replica until that design exists.

`tests/performance/run.py` runs against the dedicated `queueflow-performance` Compose stack only; `.performance/.env` must contain generated local credentials, never operational credentials. `tests/performance/operational.k6.js` is the client workload and `staff.mjs` its authenticated worker. `compose.performance.yaml` isolates ports 8083/55434 and database `queueflow_performance`. Machine-readable final summaries and sampled peaks are in [load-results.json](load-results.json). Raw private harness logs remain ignored.

Direct aggregate database checks over 759 retained benchmark tickets found zero FIFO violations, duplicate active desks, duplicate per-service display numbers and overlapping desk sessions. See [queue invariants](queue-invariants.json). These checks include retained diagnostic traffic and do not make the failed 250-client run a pass.

Reproduce with `npm run performance:setup` then `npm run test:load` from the repository root. Docker and Python 3.11 must be available. Setup creates only the guarded local performance database; repeated runs retain benchmark records. The runner now generates a fresh UUID namespace and exits nonzero if any k6 case fails. Thresholds additionally require zero unexpected HTTP errors; the recorded 250-client result fails either policy.
