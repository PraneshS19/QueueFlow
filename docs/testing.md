# Verification

Final release evidence is in [release-results.json](testing/release-results.json), [sequential final checks](testing/final-checks.json), [clean installation](testing/clean-install.md), [operational load](performance/performance-report.md) and the [release checklist](../RELEASE_CHECKLIST.md). These supersede older suite counts below. The final cached-CSRF matrix passes functional/error checks at all four levels, but 250-client API P95 is about 10 seconds. The earlier amplified-CSRF failure is retained separately; expected 409 queue races are distinguished from 429/transport errors.

The QR clipboard assertion now waits for asynchronous copy completion without changing its expected content. Headed Windows Chrome reproduced empty clipboard reads even on a focused blank page; headless Chrome round-tripped the same text. Retain the headed limitation separately from the final full-suite mode. Both modes verify the print request and generate a real authenticated PDF in a separate Chrome process to avoid printToPDF collisions. No API response is mocked by this harness adjustment.

## Refinement coverage

The expanded TypeScript suite contains 25 tests, including calendar/DST reporting, clipped counter utilisation reconciled to database fixtures, high-water token sequences, twelve simultaneous guests with two distinct staff owners, administrator deactivation races, versioned ML trust, readiness failures, private cache policy and CSV formula neutralisation.

Python also covers mixed provenance, corrupt causal targets, split minimums and a full 90-day × 24-hour forecast request. Runtime inference dependencies have a separate lockfile; plotting and test tools remain in development. Ruff checks Python formatting.

The real browser suite has five tests. The expanded workflow uses five customers and two actual staff accounts in seven separate contexts, and verifies ownership, FIFO, cancellation, no-show, completion, offline recovery and refresh. The control audit covers CSV download, QR copy/print PDF, settings save/restore including Asia/Dubai, history pagination/search, Help, command menu, mobile drawer and sign-out. A twelve-screen Axe audit includes data-dependent heatmap contrast and profile labels. Its aggregate timeout allows all twelve scans without reducing accessibility rules.

Set `E2E_REPORT_DIR` and `E2E_RESULTS_DIR` to retain separate real and mock reports. Final local runs use `playwright-report/real` and `playwright-report/mock`; generated reports are ignored. Committed evidence includes [69 actual responsive captures](design/audit/README.md), control inventories and [ML figures](machine-learning/model-comparison.md). The matrix covers 22 production routes and the component preview at 1440/768/390px; separate viewport tests cover 320/375/1024/1280/1920px.

Run TypeScript, lint and production builds before release. Root Vitest tests run contract rules, the valid-null HTTP response regression and real PostgreSQL integration. Integration fixtures use a unique organisation and clean up only their own records. Their connection is the configured DATABASE_URL; use a disposable development database, never production.

Queue tests exercise 20 simultaneous unique joins, duplicate request recovery, prevention of duplicate active guest tickets, two simultaneous staff calls, explicit lifecycle rules, counter ownership, closed counters, session rotation/persistence, invalid credentials, CSRF rejection, role restrictions, ticket privacy and idempotent cancellation. They also verify bootstrap password hashing/account preservation, historical pagination, record retention and independent guest join budgets behind a shared campus IP. Prisma's advisory lock result must be cast to a supported type; this is covered by the real concurrency tests.

Default Playwright tests use three independent browser contexts for customer, staff and administrator. They join, refresh, call, start, complete and inspect actual analytics; they also disconnect/reconnect a customer, recover missed state and mark a no-show. The accessibility suite runs Axe WCAG 2 A/AA and WCAG 2.1 AA checks across public, ticket, login, display and all major management screens. Automated checks are complemented by rendered screenshot review and keyboard navigation. Automated accessibility passing is not a claim of a formal human accessibility audit.

The separate mock frontend suite records required-width screenshots at 320, 375, 390, 768, 1024, 1280, 1440 and display 1920. It also tests guest recovery/cancel/unavailability, staff lifecycle/history/403 and persisted service creation. To run against a separate Vite preview, set VITE_DATA_MODE=mock for that server and E2E_MODE=mock / E2E_BASE_URL for tests. The normal application and normal browser suite use the real API.

Pytest verifies feature validation, numerical bounds, zero counters, internal authentication, inference fallback, seasonal forecast sufficiency/means, deterministic causal simulation, metric calculations and full training/artifact loading. The offline evaluation compares models on chronological validation/test data. It does not invent real-data accuracy.

`node scripts/verify-restart.mjs` exercises the actual Docker deployment: create a private ticket, restart API, verify session/ticket, restart PostgreSQL, verify again, stop ML, confirm deadline-bounded baseline, restore ML and cancel the verification ticket. This test changes only the local development stack.

GitHub Actions defines the same verification against disposable PostgreSQL plus container builds. The workflow has been prepared locally; a hosted Actions run is unverified until a repository is published to an authorised GitHub account. Actual external-domain cookie/WebSocket behaviour, TLS, paid-plan uptime and real separate physical devices require the eventual provisioned deployment.

## Independent engineering review verification

The final suite has 26 TypeScript tests, executed with PostgreSQL database defaults UTC and Asia/Kolkata; 15 Python tests; seven real-API Chrome tests and six labelled preview tests. See [exact results](reviews/review-fixes.md) and [structured evidence](testing/review-results.json).

For the Windows desktop run, `E2E_EXECUTABLE_PATH` selects official Google Chrome for Testing and `E2E_HEADED=true` selects a visible browser. The original CSV disk assertion is retained; the test also saves a file and checks byte equality and SHA-256. Native print-dialog invocation is captured in the headed harness, then the real authenticated page is rendered to PDF using the same Chrome headlessly. Physical printing is not claimed.

The new real-backend scenarios verify non-Admissions service IDs, stale QR keyboard entry, 200% text, recall counts, real Web Audio starts, mute/interruption/refresh and real WebSocket transport loss while HTTP recovery remains available. A completely fresh acceptance database received all migrations, seed and inactive synthetic metadata before the seven-scenario run.

`node scripts/verify-shared-address.mjs` measures a local HTTP request mix with 100 virtual readers and ten event-refresh rounds. Only loopback hosts are accepted. `LOAD_SNAPSHOT_MS`, `LOAD_TICKET_MS` and `LOAD_OUTPUT` select the modeled policy and output. Baseline 15/10-second versus connected 60/60-second schedules recorded 3,000 versus 2,200 HTTP 200 responses in 59.6 seconds each, without raising rate limits. These are actual HTTP counts for a model, not 100 live browsers; private-ticket reads are anonymous/null, and independent poll/event scheduling may overestimate overlap. Latencies vary with local contention and are not evidence of a latency improvement or campus capacity. The disconnected application still polls at 15/10 seconds.

`VERIFY_BASE_URL`, `VERIFY_COMPOSE_PROJECT` and `VERIFY_COMPOSE_FILE` allow the existing restart verifier to target an isolated Docker stack. Defaults still target localhost:8080. The local [backup evidence](testing/backup-restore.json) and [operations runbook](deployment/operations.md) distinguish the completed disposable restore from pending provider recovery acceptance.
