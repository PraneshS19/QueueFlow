# QueueFlow — independent review fixes complete

Finalised 16 December 2026 (Asia/Kolkata). Branch: codex/review-fixes; baseline: 64eb6c6. Original source history, data, design identity and Desktop review ZIP are preserved. See docs/reviews/review-fixes.md for the independent change decisions, exact results and limitations.

## Verified work

Both supplied review files were read completely. git apply --check passed on the clean baseline; all eleven patch files were independently reviewed and applied without conflicts or migrations. Fixed session-timezone reporting, occupied-counter and existing-ticket previews, private recall counts/reminders/audio, fresh service selection and keyboard entry. Additional fixes include explicit cohort/event-day labels, full-name data tables, completed-day forecast inputs, compact mobile selection and lower connected polling overhead without raising limits.

## Final test results

Tests executed 15 December 2026 against isolated databases and actual Windows Google Chrome for Testing159.0.8154.59:

- TypeScript/PostgreSQL UTC:26/26 (six files),9.60s.
- TypeScript/PostgreSQL Asia/Kolkata:26/26 (six files),10.14s. Includes explicit UTC/Kolkata midnight, DST, carry-over cohort/event totals and private recall-count assertions.
- Python:15/15,21.96s, including real simulation/training/artifact serving. Ruff and pip check passed.
- Real backend, fresh queueflow_acceptance_verified DB:7/7,101.574s, zero flaky/skipped tests; all migrations/seed/inactive model metadata registered before the run.
- Labelled preview:6/6,30.137s, zero flaky/skipped tests.
- Real Web Audio running660Hz starts, repeated recall, mute, interruption/re-enable and no refresh replay verified. Actual desktop Chrome CSV saved/read:269bytes, BOM/header, byte equality and SHA-256 recorded in docs/testing/chrome-csv.json.
- Strict typecheck, ESLint, production builds, Ruff, pip consistency and npm audit passed; zero npm vulnerabilities.
- API/web/ML Docker images rebuilt in both stacks; PostgreSQL17 reused with volumes preserved. All four original services and all four isolated services healthy. Actual isolated API/PostgreSQL restart persistence and stopped-ML deadline fallback passed and restored healthy.
- Real disposable PostgreSQL backup/restore:all11 application table counts/content digests match. Temporary dump/restore DB removed; operations/retention/rollback/monitoring runbook prepared.
- Clean visual evidence:66 actual captures of22 routes at1440/768/390px, zero page overflow. Representative changed captures inspected; recalled-ticket and200% text evidence included. No production customer export or fabricated analytics.

## Runtime and privacy

Main app with preserved data:http://localhost:8080. Separate clean demo:http://127.0.0.1:8081 (different cookie host). Original PostgreSQL5432; isolated review PostgreSQL55432. Their volumes remain separate. Transient host development servers may also run; Docker is the reference. Review/acceptance databases are disposable verification data; original data was not cleared.

Credentials remain ignored in .env/LOCAL_ACCESS.md. Raw browser reports/traces can contain credential step values; never commit or externally share them. Source, sanitised aggregate evidence and screenshots are recorded in the verified review-fixes commits; inspect git log/status for exact revisions. Original external report is retained verbatim in docs/reviews/independent-review-2026-12-15.md. The existing Desktop QueueFlow-Review.zip remains the earlier baseline snapshot and was not replaced.

## Limits and continuation

Public rollout remains on hold. No deployment, purchase, remote push or synthetic-model activation occurred. Actual HTTPS/cookies/CSRF/origins/WSS, separate-phone QR/lock/audio, intended TV, campus active-ticket/inference load, provider backup recovery/alerts and hosted CI require the real environment. Retention/recovery objectives are proposals, not guarantees. Historical partial operating-day coverage is unknown without opening-hours data.

Connected safety refresh is60s; disconnected snapshot/ticket polling remains15/10s, with immediate reconnect fetch. Local modeled HTTP counts were3000 versus2200 with100 anonymous readers/ten refresh rounds; this is not campus capacity, and private null-ticket reads/independent timers limit inference. Physical audible delivery is not certified. Synthetic models remain inactive and the mathematical baseline operational.

Use npm.cmd on Windows. Loopback/Docker/Git writes require escalated execution in this sandbox. Do not spawn agents or provision public resources. Preserve secrets, existing data and Git history. The next phase is authorised hosted/device acceptance; no manual product assembly is required.
