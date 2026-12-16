# QueueFlow academic documentation

This report describes the implemented single-organisation college queue system. It distinguishes verified local behaviour, synthetic experiments and unverified hosted/device acceptance. No campus survey or measured real-world waiting-time reduction is claimed.

## Abstract

QueueFlow replaces a physical waiting line with anonymous digital tickets, staff-controlled counters and administrator reporting. PostgreSQL transactions own FIFO order and state transitions; Socket.IO signals clients to fetch authoritative REST state. React provides responsive customer, staff, administrator and display interfaces. A separate Flask service supports versioned regression inference with a mathematical fallback. Synthetic experiments compare three regressors against the baseline. Deployment preparation targets Docker or Vercel/Render/Neon; public provisioning requires separate approval.

## Introduction and problem statement

A manual queue typically relies on physical presence, verbal calls and handwritten records. These mechanisms provide limited remote visibility and make consistent historical reporting difficult. This is a motivating workflow description, not a measured study of a particular institution. The engineering problem is to coordinate concurrent arrivals and counter operations while retaining fair ordering, private ticket recovery and recorded outcomes.

## Existing and proposed systems

The reference existing workflow is an in-person line with staff calling the next visitor. QueueFlow proposes configurable service queues, independent counters, recoverable guest tickets, visible lifecycle states and recorded analytics. It preserves staff discretion for recall/no-show and never silently advances a visitor out of order. It does not implement appointments, payments, SMS, priority queues or multi-tenant signup.

## Objectives, scope and limitations

Objectives are concurrent FIFO correctness, accessible digital entry, authenticated counter ownership, reliable reconnect/restart recovery and interpretable estimates. Scope is one organisation and one persistent API instance. A distributed fanout/rate-limit design is required before horizontal scaling. Physical devices, campus networks and production provider reliability are separate acceptance environments. Synthetic ML accuracy does not establish operational performance.

## Functional requirements

Customers select a service, join without personal contact information, track a private ticket and cancel while waiting. Staff authenticate, select/open their desk, call, recall, start, complete or mark a no-show, and review history. Administrators manage services/counters/staff, settings, QR codes, CSV exports and analytics. A public display shows token/counter information without customer credentials. Inference must fail safely and trained models require observed-data validation and registry activation.

## Non-functional requirements

Queue transitions must be transactional and idempotent where specified. Private state uses PostgreSQL-backed HTTP-only sessions, CSRF/origin checks and server role/ownership validation. The UI must preserve keyboard access, reduced motion and usable layouts across viewports. Operational observability, backups and recovery objectives require provider configuration before rollout. Load measurements are bounded by their actual local test environment; no universal throughput/SLA is assumed.

## Hardware and software requirements

Development uses Node 24.11+ below 25, Python 3.11, PostgreSQL 17 and a Linux-container-capable Docker engine. Exact npm and Python dependencies are pinned in lockfiles. Chrome/Playwright runs browser acceptance. Actual benchmark hardware and resource measurements belong in the performance report. Production capacity must be selected from measured load and recovery requirements rather than these development prerequisites.

## Feasibility study

Technical feasibility is supported by implemented interfaces, relational constraints and verified local lifecycle tests. Operational feasibility depends on staff training, a reachable HTTPS hostname, campus connectivity and physical display/phone acceptance. Economic feasibility varies: local demonstrations avoid hosting charges, while a persistent API/private ML service and reliable storage incur provider costs. No financial commitment has been made; current official pricing and assumptions are documented separately.

## System architecture and database design

The React client uses a typed gateway. Express owns authentication, organisation permissions and queue transactions; Prisma accesses PostgreSQL. Socket messages contain public invalidation metadata. Internal authenticated HTTP connects Express to Flask. The database includes Organisation, User, Service, Counter, Queue, Token, TokenEvent, CounterSession, Prediction, ModelVersion and Session. Schema details, optional relations and partial unique constraints are in the database documentation and actual migrations. See diagrams.md and ../database/er-diagram.md.

## Module descriptions

Customer modules implement service selection, joining, lifecycle display and sound consent. Staff modules separate counter control, queue tables and workspace navigation. Administrator modules implement management, recorded analytics and evaluation views. Authentication/security middleware handles session rotation, CSRF, rate limits and roles. Queue services implement locked state transitions; read services derive positions and snapshots. Python modules separate simulation, training, validation, inference and forecasting.

## Queue management algorithm

Join acquires the relevant organisation/service/guest locks, checks availability and existing active tickets, reuses a matching idempotency key or allocates the next sequence, then commits the token and event. Call-next locks the desk/service and selects the earliest waiting ticket with database locking. Only the owning staff member or administrator may act. Valid transitions are WAITING→CALLED→SERVING→COMPLETED, WAITING→CANCELLED and CALLED→NO_SHOW. Recall appends an event without changing CALLED. Commit precedes notification; reconnect/polling fetch authoritative state.

## Machine learning methodology

The seeded event simulator captures causal arrival-time features. Purged chronological train/validation/test splits prevent outcome labels crossing the next split boundary. Linear regression, random forest and gradient boosting compete with the capacity baseline; validation MAE selects the candidate and held-out scores are reported. Preprocessing is fitted only on training data. Synthetic models remain inactive. Forecasting uses weekday/hour means on sufficient completed local activity days; missing opening-hour coverage remains a limitation.

## Implementation details

The npm workspace shares strict TypeScript contracts. Express 5, Prisma 7/PostgreSQL 17, Socket.IO 4, React 19/Vite 8 and Flask/sklearn form the established stack. UTC instants are stored in timestamptz fields; organisation IANA timezones define calendar reports. Reporting uses ISO inputs/epoch outputs to avoid raw session-timezone decoding differences. Token recall counts remain private. CSV quotes and neutralises formula prefixes. Audio requires consent and handles suspension; background delivery is not guaranteed.

## Testing methodology

Unit/contract tests are complemented by real PostgreSQL concurrency, permissions, lifecycle, DST/reporting and CSV security tests. Browser tests use independent customer/staff/admin contexts, actual backend data, offline recovery and actual disk downloads. Axe and keyboard/text-enlargement checks supplement rendered screenshots. Python tests exercise simulation, leakage/provenance validation, training and artifact serving. New release verification uses a fresh disposable database; load tests must remain isolated and report failures rather than weaken assertions.

## Results and discussion

The final source passes 26 TypeScript/PostgreSQL tests, 19 Python tests and separate real/preview Chrome suites; exact final durations and source references are in [release-results.json](../testing/release-results.json). Timezone reporting passes under both UTC and Asia/Kolkata defaults. A source-only installation and actual restart/outage checks provide independent evidence beyond unit tests.

The synthetic random forest test MAE is 4.7163 minutes versus baseline 8.8138, RMSE 8.1196 and R² 0.97491. These demonstrate the experimental pipeline only. Full-hour forecast evaluation uses a different denominator from the legacy nonzero-cell result. The final client-matched load workload passes functional/error assertions at 10/50/100/250 clients, but 250-client API P95 is approximately 10 seconds. Earlier amplified-CSRF failures are retained. Thus this report does not equate functional passing with acceptable campus response times or real-world ML accuracy.

## Conclusion and future enhancements

QueueFlow implements a persistent digital queue with explicit state transitions, private recovery and separately governed inference. The local demonstration, reproducible installation and operational preparation are verified. Remaining rollout gates are agreed latency/capacity targets and physical/hosted acceptance. Future extensions could include opening-hours coverage, evaluated real-data retraining, appointments or distributed deployment; these must not be represented as implemented features.

## References

- PostgreSQL documentation: https://www.postgresql.org/docs/17/explicit-locking.html — locking and concurrency.
- Socket.IO documentation: https://socket.io/docs/v4/ — event transport and reconnection.
- scikit-learn documentation: https://scikit-learn.org/1.7/ — regression, pipelines and metrics.
- Express session middleware: https://expressjs.com/en/resources/middleware/session.html — sessions and cookie configuration.
- Project primary evidence: ../api/openapi.json, ../../apps/api/prisma/schema.prisma, actual migrations, ../testing.md and ../reviews/review-fixes.md.

These are technical primary references. No unverified research paper, survey, experimental participant count or real-world accuracy claim is cited.
