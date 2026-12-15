# Verification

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
