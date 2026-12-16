# QueueFlow operational load report

This report records the pre-optimisation release. See the [performance optimisation report](optimisation-report.md) for the paired measurements and current capacity gates.

Final workload checked 16 December 2026. All traffic targeted the project-owned local `queueflow-performance` stack. This is bounded operational stress evidence, not a campus throughput certification or an availability SLA.

## Method and environment

k6 v2.4.0 runs from the immutable image digest in `tests/performance/run.py`. Windows host: Intel i5-13420H, 12 logical CPUs, 16.86 GB RAM, Node 24.11 and Docker 29.10.1. The Linux engine reports 12 CPUs and a shared 2,057,371,648-byte memory ceiling (1.916 GiB). Other original/demo/clean stacks share the engine. The final matrix ran without concurrent training or automated browser suites; it is still not dedicated hardware. [Environment](environment.json).

Each case restarts only the isolated API to reset its rate window and uses a fresh UUID namespace. Customers join five services, receive repeated public Socket.IO invalidations, refresh snapshots and relevant private tickets after 200 ms coalescing, cancel, disconnect after 12 seconds and reconnect for another eight seconds. HTTP delays extend actual duration. A separate authenticated administrator operates five counters concurrently for 40 seconds. This models concurrent counter operations by one actor; independent staff ownership is covered by real-browser/integration tests. Existing benchmark history/backlog is retained between cases.

The worker caches CSRF and consumes login token rotation, matching the actual application client. A prior worker requested CSRF before every mutation; that amplified scenario is retained separately, including its failure. The corrected helper does not raise API limits or remove any business/error assertions.

## Final cached-CSRF matrix

| Clients | HTTP requests | Mean ms |  P95 ms |   P99 ms | Requests/s | Raw HTTP failure % | Unexpected % | Checks    |
| ------: | ------------: | ------: | ------: | -------: | ---------: | -----------------: | -----------: | --------- |
|      10 |           148 |   92.98 |  395.18 |   565.53 |       7.04 |             10.811 |        0.000 | 50/50     |
|      50 |          1985 |  299.94 |  688.56 |  1794.13 |      89.54 |              2.368 |        0.000 | 250/250   |
|     100 |          2372 |  865.49 | 2033.56 |  3379.25 |      90.55 |              1.223 |        0.000 | 500/500   |
|     250 |          2661 | 3103.22 | 9998.99 | 10483.19 |      67.60 |              0.639 |        0.000 | 1250/1250 |

Every final case exited zero with all checks passing, zero unexpected customer HTTP errors and zero worker errors. Raw HTTP failures are expected 409 conflicts when cancellation races a staff transition or a terminal ticket is cancelled again. Customer HTTP totals exclude separate staff traffic and WebSocket handshake/frame traffic. No 429 or 5xx customer counter was observed in the final summaries.

| Clients | Event mean / P95 / P99 ms    | API peak CPU / MiB | PostgreSQL peak CPU / MiB | ML peak CPU / MiB | DB peak active / total* | Staff calls / completions / errors | Samples |
| ------: | ---------------------------- | ------------------ | ------------------------- | ----------------- | ----------------------- | ---------------------------------- | ------: |
|      10 | 44.39 / 256.70 / 404.70      | 144.41% / 371.00   | 50.96% / 49.68            | 9.28% / 101.60    | 5 / 11                  | 10 / 12 / 0                        |       7 |
|      50 | 392.45 / 1295.00 / 1512.53   | 148.81% / 247.30   | 68.28% / 51.02            | 14.09% / 98.15    | 3 / 11                  | 37 / 37 / 0                        |       8 |
|     100 | 1283.52 / 2671.60 / 3030.00  | 135.10% / 250.10   | 72.84% / 52.40            | 5.02% / 98.16     | 6 / 11                  | 25 / 25 / 0                        |       9 |
|     250 | 5182.54 / 9433.75 / 10351.75 | 134.41% / 250.40   | 83.88% / 52.20            | 17.50% / 94.61    | 7 / 11                  | 15 / 15 / 0                        |      13 |

*Sampler included. Active/total connections are periodic PostgreSQL samples, not continuous pool instrumentation. API pool max is 10; PostgreSQL also sees the sampler. CPU percentages are Docker units (about 100% per core), and sampled peaks can miss short spikes. Memory excludes unmeasured web/k6/other containers and is not a whole-host peak.

Socket latency is publication timestamp to k6 JavaScript handler, not pure network latency. k6 uses synchronous HTTP inside callbacks, so handler backlog/load-generator scheduling is included. API/k6 share the Docker host clock; no negative clock samples occurred. These are protocol-level clients, not 250 rendered React browsers.

## Material latency limitation

A functional pass does not establish acceptable service speed. At 250 clients, API P95 was **9,998.99 ms**, P99 **10,483.19 ms**; event-handler P95 **9,433.75 ms**, P99 **10,351.75 ms**. This is not a suitable unconditional response-time claim for a live campus queue. Agree a latency/error budget and a lower pilot envelope or resolve the bottleneck on the selected infrastructure before broad rollout. The bounded run is too short to establish sustained capacity, memory stability, long-running session behavior or production reliability.

## Retained failures and comparisons

The [per-request-CSRF stress report](stress-with-per-request-csrf.md) and [complete earlier summaries](load-results-per-request-csrf.json) preserve the previous instrumented 250-client failure: 743/1,022 checks, 219 customer HTTP 429 responses and 222 unexpected errors. A later published-helper smoke with retained backlog also exhausted the worker account budget. Investigation found a redundant CSRF GET before every staff mutation; the production client already caches that token. The final matrix above corrects that harness mismatch. The earlier failure is not erased, and the corrected functional pass is not presented as proof that shared-NAT saturation is impossible.

An even earlier sequential diagnostic reused rate windows/idempotency IDs and is not valid independent capacity evidence. An intermediate uninstrumented independent run passed all four levels but had 9,876.8 ms event-handler P95 at 250. Different worker policies, backlog, instrumentation and host contention prevent a causal before/after latency-improvement claim. The older 3,000-versus-2,200 request-mix exercise is also a different workload.

## Refetch behavior, ordering and recommendations

The frontend coalesces 200 ms invalidation bursts and only refreshes private tickets for their own service. Snapshots remain global because they show all-service availability. Healthy sockets retain 60-second safety polling; disconnected tickets/snapshots use 10/15-second recovery polling with immediate online/reconnect resynchronisation. Revision deduplication and listener/timer cleanup remain. Limits stay 3,000 requests/IP/minute, 300 established-session/account/minute and 10 guest joins/minute. Public snapshot fanout and campus NAT headroom remain important constraints.

Direct aggregate database checks cover retained benchmark records and detect eligible earlier tickets bypassed at call time, duplicate active desks, duplicate service display numbers and overlapping desk sessions. [Queue invariants](queue-invariants.json) records actual counts; these checks do not certify every possible future scheduling sequence.

Before deployment, repeat on dedicated chosen instances with realistic staggered attendance, independent staff sessions, sustained traffic, campus NAT distribution and an agreed P95/P99/error target. Separate database/API pressure from generator backlog. Consider service subscriptions/aggregation and distributed limiting/fanout only if measurements justify them; keep one API replica until that design exists.

## Reproduce

Run `npm run performance:setup`, then `npm run test:load` from the repository root with Docker and Python 3.11 available. Setup generates private credentials and uses only database `queueflow_performance` on loopback 55434, web 8083 and its own Compose project. Never use operational credentials. k6 rejects other origins. Each run gets fresh per-case UUIDs and independent rate windows. The runner exits nonzero if a k6 case fails; thresholds require all business checks, zero unexpected HTTP errors and zero negative clock samples. Historical benchmark rows are retained. No test targets public infrastructure.
