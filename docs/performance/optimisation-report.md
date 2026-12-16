# QueueFlow performance optimisation

Measured locally on 16 December 2026. The comparison starts from release handover `ab9c5f8` and uses branch `codex/performance-optimisation`. The scope is the existing single-organisation application, with a single persistent API process and the production rate-limit values.

## Results

**100 customers is the highest burst level that met both latency targets and all correctness and error gates in two runs.** API P95 was 740.7 and 898.6 ms. Passive Socket.IO P95 was 1,093.2 and 1,031.2 ms. Busy-handler P95 was 1,468.0 and 1,799.2 ms. Private ticket refresh reached 2,171.8 ms in the repeat, which matters when setting a pilot experience target.

At 250 customers, the paired API P95 fell 79.3%, from 10,874.1 to 2,245.6 ms. The repeat fell from 10,758.0 to 2,156.0 ms. Passive delivery met 2,000 ms both times. Successful-response P95 was 3,258.8 and 3,063.0 ms, and customers received 939 and 946 HTTP 429s. The 250-client case failed the complete gate. Fast rejected requests pull down aggregate latency. The original release reported 9,998.99 ms API P95 and 9,433.75 ms event-handler P95 at 250. The unchanged reproduction measured 9,968.5 and 9,245.0 ms with zero unexpected and staff-worker errors. [Original report](performance-report.md).

| VUs | Version | Customer HTTP P50 / P95 / P99 ms | Customer HTTP/s | HTTP 429 | Unexpected HTTP | Staff errors |
| --: | ------- | -------------------------------: | --------------: | -------: | --------------: | -----------: |
|  10 | Before  |             74.8 / 351.0 / 483.7 |             4.7 |        0 |           0.00% |            0 |
|  10 | After   |             32.5 / 313.3 / 345.4 |             2.2 |        0 |           0.00% |            0 |
|  50 | Before  |        429.6 / 1,088.5 / 2,181.1 |            39.6 |        0 |           0.00% |            0 |
|  50 | After   |            110.0 / 637.0 / 925.5 |            20.6 |        0 |           0.00% |            0 |
| 100 | Before  |        890.7 / 2,854.8 / 3,763.0 |            48.8 |        0 |           0.00% |            0 |
| 100 | After   |          201.9 / 740.7 / 1,504.7 |            47.1 |        0 |           0.00% |            0 |
| 250 | Before  |    2,660.6 / 10,874.1 / 11,244.5 |            62.4 |        0 |           0.00% |            0 |
| 250 | After   |        925.2 / 2,245.6 / 4,524.2 |            95.0 |      939 |          24.11% |            2 |

| VUs | Passive event P95 ms before → after | Busy handler P95 ms before → after | Private refresh P95 ms after | Customer notifications/s before → after | Customer HTTP per successful mutation response before → after | API P95 reduction |
| --: | ----------------------------------: | ---------------------------------: | ---------------------------: | --------------------------------------: | ------------------------------------------------------------: | ----------------: |
|  10 |                         5.0 → 876.2 |                      309.8 → 877.0 |                        936.6 |                               9.2 → 1.2 |                                                     4.8 → 2.2 |             10.7% |
|  50 |                        11.0 → 916.5 |                    1,695.0 → 963.0 |                      1,280.5 |                            185.8 → 14.6 |                                                     8.5 → 4.2 |             41.5% |
| 100 |                      10.4 → 1,093.2 |                  3,145.0 → 1,468.0 |                      1,900.2 |                            487.3 → 33.4 |                                                     6.4 → 5.3 |             74.1% |
| 250 |                      31.3 → 1,609.0 |                 10,154.0 → 6,306.2 |                      7,299.1 |                          1,210.3 → 60.9 |                                                    3.9 → 10.7 |             79.3% |

![HTTP, passive event and busy customer socket-handler latency before and after](optimisation-latency.svg)

### Repeat cases

| Series    | VUs | HTTP P95 ms | Expected-success HTTP P95 ms | Passive P95 ms | Busy handler P95 ms | Private refresh P95 ms |      Checks | HTTP 429 | Staff errors |
| --------- | --: | ----------: | ---------------------------: | -------------: | ------------------: | ---------------------: | ----------: | -------: | -----------: |
| `before2` | 100 |     2,221.6 |                      2,238.6 |           10.0 |             2,984.0 |                5,811.0 |     500/500 |        0 |            0 |
| `before2` | 250 |    10,758.0 |                     10,769.1 |           39.0 |             9,913.0 |               18,741.9 | 1,250/1,250 |        0 |            0 |
| `after3`  | 100 |       930.3 |                        951.7 |          944.4 |             2,170.4 |                2,479.4 |     500/500 |        0 |            0 |
| `after3`  | 250 |     2,372.3 |                      3,845.9 |        2,304.1 |             6,153.1 |                7,108.4 | 1,000/1,250 |    1,137 |           10 |
| `after5`  | 100 |       898.6 |                        906.3 |        1,031.2 |             1,799.2 |                2,171.8 |     500/500 |        0 |            0 |
| `after5`  | 250 |     2,156.0 |                      3,063.0 |        1,544.5 |             5,805.5 |                6,829.5 | 1,000/1,250 |      946 |            5 |
| `before6` |  10 |       331.4 |                        335.1 |           16.1 |               241.3 |                  649.4 |       50/50 |        0 |            0 |
| `after6`  |  10 |       235.4 |                        262.9 |          915.4 |               922.0 |                  983.0 |       50/50 |        0 |            0 |
| `before6` |  50 |       615.5 |                        617.7 |           23.2 |             1,579.0 |                2,648.9 |     250/250 |        0 |            0 |
| `after6`  |  50 |       717.3 |                        723.3 |          982.8 |             1,021.0 |                1,395.8 |     250/250 |        0 |            0 |

The second 50-client pair had a higher API P95 after optimisation, from 615.5 to 717.3 ms, while busy-handler and private-refresh latency fell. Both final 50-client bursts met the API and Socket.IO targets. At 10, the collection window raises the event latency when the database is otherwise idle. It stays within the proposed socket budget.

### Endpoint timings at 250 VUs

| Endpoint                                    | Customer P95 ms before → after | API request-time P95 ms before → after |
| ------------------------------------------- | -----------------------------: | -------------------------------------: |
| `GET /api/v1/snapshot`                      |              3,482.6 → 1,272.4 |                         2,967.0 → 16.0 |
| `GET /api/v1/auth/csrf`                     |              1,712.6 → 1,579.7 |                            17.0 → 26.0 |
| `POST /api/v1/queues/join`                  |             11,284.8 → 4,861.2 |                      9,294.0 → 3,558.0 |
| `GET /api/v1/tickets/current`               |              5,269.9 → 1,573.9 |                        3,433.0 → 407.0 |
| `POST /api/v1/tickets/cancel`               |              3,268.6 → 1,407.8 |                        1,709.0 → 341.0 |
| `POST /api/v1/staff/counters/:id/call-next` |                              — |                        2,029.0 → 492.0 |
| `POST /api/v1/staff/tokens/:id/start`       |                              — |                        1,190.0 → 332.0 |
| `POST /api/v1/staff/tokens/:id/complete`    |                              — |                        2,131.0 → 219.0 |

### Pool, driver and sampled resources

| At 250 VUs                         |   Before |    After |
| ---------------------------------- | -------: | -------: |
| Pool acquisitions                  | 25,332.0 | 14,276.0 |
| Pool-acquire worst window P95 ms   |  1,382.1 |    123.4 |
| Lock SQL worst window P95 ms       |    599.4 |    147.8 |
| Other SQL count                    | 24,675.0 | 10,170.0 |
| ML `/predict` call count           |    758.0 |      0.0 |
| ML `/predict` worst window P95 ms  |     96.6 |        — |
| Session SELECT count               |  2,651.0 |  2,999.0 |
| Session SELECT worst window P95 ms |     38.9 |     15.5 |
| Session UPDATE count               |  2,082.0 |  2,498.0 |
| Session UPDATE worst window P95 ms |     55.5 |     15.1 |
| Session INSERT count               |    503.0 |    503.0 |
| Session INSERT worst window P95 ms |     69.2 |     15.4 |
| Pool peak busy slots               |     10.0 |     10.0 |
| Pool peak waiting acquisitions     |    316.0 |     93.0 |
| Event loop worst window P95 ms     |     43.8 |     20.4 |
| Event loop worst measured delay ms |    217.3 |     92.7 |

| Process  | Before at 250 VUs CPU / RAM MiB | After at 250 VUs CPU / RAM MiB | After at 50 VUs sustained CPU / RAM MiB |
| -------- | ------------------------------: | -----------------------------: | --------------------------------------: |
| api      |                  140.4% / 261.1 |                 123.4% / 192.6 |                           75.4% / 223.4 |
| postgres |                   77.5% / 134.0 |                 129.9% / 189.3 |                           42.1% / 193.2 |
| ml       |                    14.8% / 27.5 |                    0.0% / 15.3 |                            19.8% / 23.1 |
| k6       |                   57.3% / 232.5 |                  73.2% / 216.3 |                            17.2% / 70.9 |

CPU percentages are relative to one logical core. In the profiled repeat, k6 peaked at 81.5% on the 12-logical-core shared host. There is no sampled evidence of generator-wide CPU saturation, and the idle observer alongside the busy callbacks demonstrates that the callbacks themselves accumulated work. The samples cannot rule out short scheduling stalls. At the final 250-client level, PostgreSQL active/total/lock-waiting sampled peaks were 2/11/0, versus 6/11/5 in the first paired baseline. Pool sampling separately captured all ten slots busy and 93 pending acquisitions in the final run. PostgreSQL sampling is sparser and measures different states from the Node pool.

At 250, joins remained the largest customer-side endpoint tail. Even with admission before pool checkout, simultaneous joins compete for the same service rows as staff operations. Snapshot read P95 at the API fell to 16 ms while the same endpoint still took 1,272.4 ms to the customer at P95. That gap includes client/transport scheduling and server ingress outside the request logger. The measured HTTP rate rises at 250 partly because the improved path admits more work sooner and returns many immediate 429s. The lower rate at 50 reflects fewer refresh requests at the same VU count. Successful mutations, staff totals and raw HTTP rates are recorded separately. [Aggregate benchmark evidence](optimisation-results.json).

The earlier database/ML-only candidate reached 6,544.1 ms API P95 and 744 HTTP 429s at 250. The 450 ms public push candidate reached 2,376.5 ms with 1,025 HTTP 429s and 2,256.0 ms passive P95. Both results are retained. Admission and the 850 ms window brought passive P95 below two seconds at 250 while reducing the pool peak, but shared-IP traffic and the join tail still prevented a pass.

### 50-client sustained run

| Measure                                               |                       Result |
| ----------------------------------------------------- | ---------------------------: |
| Constant workload / elapsed with grace and collection |             15 min / 965.9 s |
| Completed customer journeys / interrupted at shutdown |                      579 / 8 |
| Customer HTTP requests / throughput                   |    15,207 / 15.82 per second |
| API P50 / P95 / P99                                   |      57.8 / 158.9 / 208.9 ms |
| Passive socket P50 / P95 / P99                        |     873.0 / 913.0 / 943.9 ms |
| Busy socket handler P50 / P95 / P99                   |     875.0 / 916.0 / 970.0 ms |
| Private refresh P50 / P95 / P99                       | 956.0 / 1,050.0 / 1,097.0 ms |
| Checks / unexpected HTTP / staff-worker errors        |          2,919/2,919 / 0 / 0 |
| Actual staff calls / completions                      |                    570 / 568 |

The raw k6 HTTP failure count was 931, all expected HTTP 409 lifecycle conflicts. No customer request received HTTP 429 or 5xx. The generator ended eight journeys at the configured grace deadline. Each VU had been scheduled for the full 15 minutes, with arrivals and reconnects paced as specified below. There was no whole-run pre-optimisation soak, so this is an absolute sustained result.

The ESM rate-limiter probe captured 36,017 store increments. The worst five-second window P95 was 0.131 ms and their summed elapsed time was 518 ms. That measures the in-memory increment, including completion scheduling. It excludes the rest of the middleware and session path. The shared-IP request budget was the binding constraint in the failed burst even though the store increment itself was inexpensive. The sustained pool peak was 21 pending acquisitions, with a worst-window P95 of 25.6 ms. Paired high-load profiling used a CommonJS probe that captured driver and inference timings but did not hook the production ESM limiter. The rate-store timings use the ESM probe from the soak and second 10-/50-client pairs.

## What caused the long tail

- **Database connections queued behind repeated work and service locks.** In the repeated 250-client baseline, the ten-slot Node pool reached 311 waiting acquisitions. Its worst five-second window had an acquisition P95 of 1,365.8 ms, compared with 33.9 ms for other SQL statements and 387.6 ms for the lock statements. The pool timings include waiting for a slot. SQL timings cover client/server round trips and can include time waiting on locks.
- **A broadcast could trigger one public read per connected customer.** Each mutation produced a legacy invalidation. A client batched its own callbacks, but every client still refetched the same public projection. The passive probe received baseline events quickly. Synchronous requests in the benchmark's busy socket callback then delayed subsequent event handling and private refresh, magnifying the customer-side tail. Faster reads alone caused the generator to process more events within its session, hitting the shared-IP ceiling.
- **The local estimator was doing remote work.** The repeated baseline made 797 `/predict` calls at 250 VUs with no active observed model. The worst five-second inference P95 was 112.4 ms. Flask compute was a secondary contributor, and avoiding those calls also avoids the feature queries performed for each waiting-ticket refresh before inference.
- **The store participates in the same connection queue.** The repeated 250-client baseline issued 2,780 session selects, 2,279 updates and 503 inserts during the observation interval. The slowest window P95 was 36.3, 53.0 and 76.5 ms respectively. Session cookies, touches, storage, rotation and the rate counters were preserved.

## Implemented changes

| Area         | Change                                                                                                                                                                                                                                           | Preserved behaviour                                                                                                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Realtime     | Negotiated clients receive one public projection covering a group of changes. The collection timer waits 850 ms and only starts when no projection is in flight.                                                                                 | Legacy event listeners, current/recent public calls, immediate reconnect and online HTTP resync, and the disconnected/safety polls. Clients refetch via REST if a projection fails.                                                                                       |
| Client data  | Guests apply the public projection directly to TanStack Query. Private ticket refresh is scoped to its service. Signed-in staff and admins still fetch their authorised snapshot and staff history.                                              | Private credentials and recall counts stay in authenticated REST responses. The websocket uses the same public projection as anonymous REST and excludes owner IDs.                                                                                                       |
| Queue reads  | Anonymous snapshots share a single in-flight read and a 250 ms cache. Publication drops the cache after the write. A parameterised PostgreSQL statement reads the private ticket, position, open/busy counters and recall count in one snapshot. | Private and staff reads remain uncached by this process cache. Cache-Control remains `no-store`. The same ticket credential, position, recall and capacity rules apply.                                                                                                   |
| Queue writes | Same-service joins queue before taking a pool slot. The allocation transaction uses fewer SQL round trips while holding locks.                                                                                                                   | Each transaction rechecks the guest and service state under PostgreSQL locks. Unique constraints, idempotency and database FIFO remain authoritative across concurrent operations. When a join reaches the front after more than ten seconds, it returns a retryable 503. |
| Prediction   | The API checks the active observed-model registry before attempting inference. It keeps recording training features at join and uses the capacity estimate for subsequent baseline reads.                                                        | The 800 ms inference deadline and response/version checks remain. Synthetic entries stay inactive. No observed model was active during the load tests.                                                                                                                    |

Public views span all services for the service chooser and waiting-room display. Service and ticket rooms still enforce server-derived membership. Sending private ticket data or a second notification per counter would add fanout and would require reauthorising each delivery across session changes. The selected design retains service-aware refresh and the existing recovery polls. No pool-size, schema/index, retention, product or UI changes were needed. Live reads use queue state and a short recent-call interval. Privileged staff reporting still uses the configured local-day window and now reuses its date formatter.

The [PostgreSQL plans](optimisation-query-plans.txt) are warm read-only probes against the common fixture. The earliest-waiter query touched 1,494 shared buffers and took 1.445 ms with no matching waiting rows for the selected service. The preceding-waiter count used the queue/status index and took 0.214 ms. The active/recent projection filter took 0.311 ms and touched 72 buffers. These are representative query shapes, with no concurrent locks or full endpoint/session cost. They support shortening transactions and reducing query volume before changing indexes or pool size. Approve further index work against realistic backlog, history depth and concurrent `EXPLAIN`/wait data.

## Workloads and measurement

The unchanged k6 script first reproduced the old matrix using the existing isolated fixture and methodology. The controlled comparison then restored a copy of the same database template per case, restarted the API to reset the in-memory rate window, and used the same pinned k6, API base build, PostgreSQL and ML images, session/CSRF sequence, five services and concurrent staff operations. Customers load a snapshot, fetch CSRF, join, observe events, cancel where applicable, disconnect and reconnect. For each burst there is one journey per VU and a 40-second worker operating five counters under one authenticated account. Independent staff role and ownership cases run in the regression suite. HTTP traffic differs because one variant can consume a public push and because a stalled callback processes fewer notifications.

An idle observer measures publication to Socket.IO callback without dependent HTTP. The busy handler measures the same interval while also making ordinary HTTP calls. Private refresh measures publication to completion of the ensuing ticket HTTP response. A negotiated view uses the earliest mutation timestamp in its batch, so its passive latency includes intentional collection, projection generation and delivery. These times use the same Docker host clock. Busy-client timings include synchronous k6 callback scheduling. React rendering and independent-network RTT require separate measurements.

The API preload records driver round trips, pool acquisitions, application event-loop delays and RSS in five-second windows. Reported window P95s are maxima across those windows. They are distinct from whole-run request P95s. Docker and database resource figures are sampled peaks and omit spikes between observations. Per-mutation request counts divide k6 HTTP requests by successful queue/ticket/staff POST responses logged by the API. Replays yielding success also count in that denominator. k6 rates and latency percentiles exclude the separate staff worker. HTTP rate and latency cover expected conflicts and all unexpected responses. The correctness gate allows only the expected statuses and also checks success of join, reconnect and private ticket recovery.

The Windows host has an Intel Core i5-13420H with 12 logical CPUs and 16.86 GB RAM. Docker 29.10.1 reported 12 shared CPUs and a 1.916 GiB Linux memory ceiling. Container Node is 24.24.0, PostgreSQL 17.12, Python 3.11.18 and the pinned generator is k6 2.4.0. The local original, demo and clean-install stacks share the engine. Staff, k6, the API and PostgreSQL share the machine, so attribution is based on the separate signals above. [Recorded environment](environment.json).

### Reproduction

Run `npm run performance:setup` to provision the isolated loopback performance stack. Run `npm run test:load` for the standard burst. For paired profiling, stop the isolated `queueflow-performance` API briefly and create a local PostgreSQL database `qf_perf_fixture` from `queueflow_performance` via `createdb --template=queueflow_performance`. Build the baseline and candidate API from their respective source revisions as separate Docker image tags. Use the current harness with `QF_LOAD_PROFILE=1`, `QF_PROFILE_IMAGE=<local-image-tag>`, a fresh `QF_LOAD_SERIES` and `QF_LOAD_LEVELS=10,50,100,250`. Every level receives a new copy of the template. Run `python tests/performance/archive.py <series>` before the harness overwrites the latest outputs in `.performance`. The loader refuses any HTTP origin other than the designated local stack.

Use `QF_LOAD_SOAK=1` and `QF_LOAD_LEVELS=50` with a fresh series for the separate 15-minute scenario. It staggers first joins, holds the first connection longer, keeps the second connection and cancellation flow, and paces repeated journeys. That exercises steady churn on a fixed number of VUs and does not replace the simultaneous-join burst. [Aggregate extraction](../../tests/performance/summarise.py), [plot reproduction](../../tests/performance/plot.py) and [invariant SQL](../../tests/performance/invariants.sql).

## Release limits and deployment sizing

Use **50 concurrent customers for the initial campus pilot** on comparable infrastructure, subject to hosted and physical-device acceptance. The 100-customer result is a verified burst ceiling for this workload. Keep a distinct pilot gate for private-ticket refresh because its P95 reached 2.17 seconds in the repeated 100-customer burst. The sustained figure applies to paced visits, reconnects and cancellations on one shared host with the existing rate limits.

For the hosted pilot, budget one always-on API instance at 2 vCPU and 512 MiB RAM, PostgreSQL capacity equivalent to 2 vCPU and 1–2 GiB RAM, and a private ML process at 1 vCPU and 512 MiB RAM. These are starting allocations with headroom over the local CPU and working-set samples. Validate equivalent capacity on the provider, confirm the connection budget with the current ten-connection API pool and retain a direct migration connection. The web build can use static hosting. Run a second-machine generator against the actual pilot edge, proxy and WSS path before raising attendance. Record mutation throughput, database and pool waits, event-loop delay, shared-IP 429s, API P95/P99, browser reconnect and the private-ticket refresh tail.

At 250 customers, raising CPU alone would still leave the shared-IP budget and costly simultaneous allocation path. Test cross-service bursts and long-running realistic campus arrivals before increasing concurrency. Further optimisation should measure whether selective server-side ticket notifications or a lighter public delta cut authenticated refresh traffic, and whether narrower database writes shorten the per-service critical section. Scaling beyond one persistent process would also require shared socket delivery, recovery semantics and distributed rate limiting. Synthetic model activation, remote pushes, deployments and purchases are outside this phase.

## Regression verification

The source at `44c93fd` passed 26/26 TypeScript/PostgreSQL tests, 19/19 Python tests, 7/7 real-stack Chrome scenarios and 6/6 preview Chrome scenarios. Strict types, lint, builds, formatting, dependency compatibility and the isolated four-service rebuild and health checks passed. Vitest and real Chrome cover simultaneous joins, concurrent desk calls, FIFO, private-ticket persistence and role ownership. The browser suite verifies reconnect, disconnected polling, recall and audio dispatch, admin analytics, and that the public socket view updates the guest UI without owner IDs. The inference test verifies the local fallback without an outbound request and the active observed-version validation. The clean stack registered synthetic metadata inactive, as before. [Exact regression evidence](../testing/optimisation-regression.json).

Direct SQL checks covered the common fixture and 27 derived databases, including both final 250-client runs and the sustained run. Every database had zero FIFO skips, duplicate display numbers, duplicate active guest or desk assignments, duplicate call events, overlapping desk sessions and active synthetic models. The common fixture held 1,589 tickets. Each final 250-client run held 1,839 tickets and the sustained run held 2,176. [Database verification results](optimisation-invariants.json).
