# QueueFlow final engineering assessment

Assessment date: 16 December 2026. Scope: the existing college MVP, one organisation and one persistent API process. The original release assessment below covers source `6875ab57cf127d079337c1654b0726232a99677d` and its handover `ab9c5f8` on `codex/final-release-preparation`. The independent-review baseline is `da67002`.

The performance follow-up on `codex/performance-optimisation` verified **100 customers in two local bursts** within the provisional 1,000 ms API and 2,000 ms Socket.IO P95 targets with zero unexpected errors. The **50-customer 15-minute pilot workload** passed 2,919/2,919 checks at 158.9 ms API P95 and 913 ms passive delivery P95. At 250 customers the paired API P95 improved from 10,874.1 to 2,245.6 ms and passive delivery reached 1,609.0 ms. The 939 HTTP 429s and two staff-worker errors keep that test outside the release envelope. See the current [performance assessment and pilot gate](docs/performance/optimisation-report.md).

**Readiness: local demonstration and deployment preparation, with explicit campus-release gates.** The application has transactional queues, recoverable private tickets, staff-owned counters, recorded administration/analytics, a public display and safe inference fallback. No public infrastructure has been created, no remote push or purchase has occurred, and synthetic ML remains inactive. The measured 250-client tail latency prevents an unconditional production-capacity sign-off.

## Verified technology versions

Local Node v24.11.0, container Node v24.24.0; Python 3.11.0 locally and Python 3.11.18 in ML; postgres (PostgreSQL) 17.12. TypeScript 5.9.3, React 19.3.1, Vite 8.4.3, Express 5.3.0, Prisma 7.10.1, Socket.IO 4.8.3; Flask 3.1.2 and scikit-learn 1.7.2. [Runtime/manifests evidence](docs/testing/release-versions.json) and committed lockfiles identify the exact tested dependency tree.

## Functional verification

Fresh PostgreSQL reporting/regression runs passed 26/26 TypeScript tests under each default timezone: UTC in 38.63 seconds and Asia/Kolkata in 44.69 seconds. Fixtures exercise midnight/DST boundaries, arrival versus event-day reporting, occupied capacity, concurrent FIFO/idempotency, permissions and session recovery. Python passed 19/19 in 40.04 seconds, including four new shadow-evaluation checks. The fresh Python checkout separately passed 19/19 in 234.29 seconds and completed generation/training/inactive registration plus pip compatibility checks. The final source also passed 26/26 TypeScript tests in 15.67 seconds. Real Chrome passed 7/7 in 136.43 seconds and the separate preview passed 6/6 in 80.18 seconds, with zero skips or flaky cases. Browser and clean-environment results are recorded in [release-results.json](docs/testing/release-results.json), distinguishing them from historical evidence.

The source-only clean installation passed fresh `npm ci`, automatic Prisma generation, database startup/migrations/development provisioning, strict typechecking, all 26 tests, production builds, four-service Docker startup and real SPA/API/readiness/service requests. Its own random credentials, database, ports and volumes are separate from the original application. [Procedure](docs/testing/clean-install.md).

## Historical release performance and correctness

The final k6 matrix uses cached CSRF and login token rotation, matching the application's session client. All assertions pass at 10, 50, 100 and 250 clients with zero unexpected customer HTTP errors and zero staff-worker errors. At 250, API P95 is 9,998.99 ms and P99 10,483.19 ms; event-handler P95 is 9,433.75 ms. A functional pass does not meet an assumed latency or sustained-campus target.

The earlier instrumented worker fetched CSRF before every mutation, adding traffic absent from the real application. Its 250-client failure (743/1,022 checks, 219 HTTP 429 and 222 unexpected errors) remains archived with full metrics. Fixing that harness mismatch does not prove NAT saturation is impossible; limits were not raised and assertions were not weakened.

The frontend now batches 200 ms event bursts and avoids unrelated-service private-ticket reads; reconnect/online resynchronisation and disconnected polling remain available. Actual API latency, P95/P99, throughput, HTTP error classifications, event-handler latency, sampled CPU/RAM and database connections are in the [performance report](docs/performance/performance-report.md). Direct aggregate checks over the retained benchmark tickets found zero FIFO violations, duplicate active desks, duplicate service display numbers and overlapping desk sessions.

## Demonstration and interface

The guarded local college environment provides five services, fifteen desks, fictional staff and 35 historical days, plus current serving/called/waiting examples. Seeded arrivals/calls follow FIFO, desk sessions do not overlap and display numbers retain a service-wide high-water mark. A reserved staff account/closed Fee payments walkthrough desk make the documented customer-to-completion sequence repeatable. [Demo guide](DEMO_GUIDE.md).

The lavender/ticket identity is preserved. Nine active tokens now fit the measured 1920×1080 viewport without hiding any, and scrollable tables have explicit keyboard focus. Populated forecast labels use primary ink to meet contrast requirements. Mobile chooser guidance is shorter and its heading takes less space. Desktop/tablet/mobile screenshots, actual 200% Chrome tab zoom, control inventories and automated keyboard/Axe checks support the visual review. Native Windows automation failed window ownership selection, so actual browser zoom was independently verified using a project-owned Chrome profile and tab zoom API. Physical devices, operating-system/background audio guarantees and formal human accessibility acceptance remain outstanding.

The 1080p fit is verified for the nine active demo desks and their actual labels. Higher desk counts, different labels and distant viewing require the physical display acceptance; no universal display-density guarantee is implied.

Headed Windows Chrome also exposed a host clipboard limitation: a focused blank page's successful write read back empty, while the same text round-tripped correctly in headless Chrome. The headed failure is retained separately; it is not reported as a passing clipboard test. The content assertion remains in the complete real-API suite. CSV saving/byte equality passed in headed Chrome before that clipboard check. Print testing captures the print invocation and produces an actual authenticated PDF in a separate process; operating-system printing is not claimed.

## Machine learning

The causal synthetic experiment compares baseline, linear regression, random forest and gradient boosting with purged chronological splits. Validation MAE selected random forest; held-out MAE is 4.7163 minutes, RMSE 8.1196 and R² 0.97491, versus baseline MAE 8.8138. These are synthetic results, never operational accuracy. Ten PNG/SVG figures, an executed notebook, mathematical equations, a model card and a reproducible offline shadow workflow are supplied. The new full-24-hour forecast evaluation has a different denominator from the legacy occupied-cell report and is explicitly distinguished. [Research report](docs/machine-learning/final-report.md).

## Security, dependencies and operations

The application retains PostgreSQL-backed HttpOnly sessions, bcrypt, CSRF, role/ownership revalidation, allowlisted origins, bounded inference, private no-store responses and formula-safe CSV. Private credentials and datasets stay outside Git. Joblib artifacts are trusted operator inputs, never public uploads. Docker API/ML run as non-root; readiness checks PostgreSQL separately from liveness. A single process owns in-memory rate limits and socket fanout; horizontal scaling requires further design.

The locked npm audit reports zero vulnerabilities. Python dependency compatibility passes `pip check`; that is not a Python vulnerability audit or a general security certification. Git-visible text was checked against every generated local password/internal key/session secret, sensitive credential filenames and UTF-8 decoding, with no matches/errors. Raw traces and private environments remain ignored.

Prepared configuration covers production HTTPS/cookies/proxy/WSS, pooled Neon runtime/direct migration connections, initial administrator provisioning, health checks, logging, backup/restore, monitoring and rollback. [Deployment guide](docs/deployment/guide.md), [operations](docs/deployment/operations.md), and [current cost assumptions](docs/deployment/cost-options.md) distinguish preparation from provisioned services. Indicative USD hosting budgets are $0 subscription for the existing local academic computer, $14.25/month base for an eligible personal portfolio, and about $89.95/month in the always-on example. These include the documented compute/storage assumptions; taxes, domains, backups, excess usage and any required workspace upgrades are additional. These are budgets, not provider quotes or availability guarantees. Hosted full-architecture options retain separate persistent API/private ML compute. Actual quotes, taxes, usage and capacity must be approved before provisioning.

Nine academic definitions have also been parsed and rendered as [standalone SVG/PNG figures](docs/academic/diagrams.md), with [per-figure evidence](docs/academic/figures/manifest.json). The renderer is temporary documentation tooling, not an application dependency.

## Remaining requirements and next steps

The [traceability matrix](REQUIREMENTS_TRACEABILITY.md) identifies implementation/evidence and any scope deviations. Establish a measured pilot attendance limit and latency/error budget; verify actual campus traffic before broad rollout. Then authorise hosting/hostnames, complete provider security/recovery/device checks and hosted CI. Collect governed real observations for offline model validation. Do not activate synthetic models or assume local screenshots establish physical-device acceptance.
