# QueueFlow project status

Updated 15 December 2026 (Asia/Kolkata). Initial implementation and product refinement are complete and locally verified. Original commit e56d7eb is preserved. Public deployment, purchases and remote Git publication remain unauthorised.

## Completed refinement

- Reviewed every production page at desktop, tablet and mobile widths. Refined typography, shadows, overview hierarchy, responsive ML cards, compact navigation, ticket lifecycle, counter selection, dense charts and accessible labels/contrast.
- Fixed calendar/DST reporting, carry-over event totals, utilisation intersected with open sessions including ongoing service, token sequence high-water marks, staff/admin concurrency and private owner metadata.
- Enforced observed-model version trust, validated training provenance/causal targets/splits, retained all forecast hours and raised the bounded payload limit for valid hourly history. Baseline remains operational.
- Hardened session persistence, API no-store policy, redacted production logs, readiness 503 responses and safe CSV export. Split staff components, removed unreachable overview code and separated inference dependencies from QA/plotting.
- Added response schemas and expanded OpenAPI, architecture and ER diagrams, API reference, ML report/charts, responsive evidence, acceptance record and deployment/readiness documentation.

## Verification

- 25 TypeScript tests passed in six files, including real PostgreSQL concurrency, independent two-staff/twelve-guest fixtures, analytics/DB reconciliation, DST, permission races, inference trust, readiness/cache and CSV safety.
- 15 Python tests passed in 21.35 seconds, including actual 60-day simulation/training/artifact-to-Flask serving. Ruff formatting and pip checks passed.
- Five real browser tests passed on the final production image in 52.1 seconds: twelve-screen Axe audit, queue lifecycle/analytics, actual management dialogs, seven-context multi-user operation and comprehensive navigation/control audit.
- Six isolated labelled preview browser tests passed in 20.8 seconds, including component keyboard/overlay behavior and required viewport coverage.
- Strict typecheck, ESLint, production builds and npm audit passed; zero reported npm vulnerabilities. Clean Linux image builds passed; all four containers are healthy.
- Actual API/PostgreSQL restart preserves private tickets and authenticated sessions. Stopped ML returns a finite mathematical baseline within the three-second deadline; ML restored. Third reporting-index migration applied.
- 69 final responsive captures cover 22 production routes plus the component preview at 1440/768/390px; no document-level overflow. All twelve contact sheets reviewed plus selected full-size captures. Additional tests cover 320/375/1024/1280/1920px. Baseline evidence has 66 production captures.
- Local documentation links and staged-secret scans pass. Generated credentials and model binaries/datasets remain ignored.

## ML evidence and limits

50,166 synthetic arrivals / 48,284 called observations over 60 business days. Random forest selected by chronological validation: synthetic test MAE 4.7163 minutes, RMSE 8.1196, R² .97491; baseline MAE 8.8138. Version queueflow-d002d93ac503 remains inactive. These are not real-world accuracy claims. Operational forecasts correctly report insufficient recorded history. See docs/machine-learning/model-comparison.md for survivor bias, training/serving distinctions, hashes, purging and promotion criteria.

## Local review

- Complete Docker application: http://localhost:8080. API/ML ports are internal; PostgreSQL is loopback-only on 5432. Use this as the review target.
- Review credentials: ignored LOCAL_ACCESS.md; configuration secrets: ignored .env. Do not print or commit them.
- Host real development web/API: 5173/4000 (transient session 93856); labelled mock preview: 5174 (session 88157). Host Flask is not running; Docker Flask is healthy.
- Browser/test records are development verification activity, not production customer traffic. Disposable fixture accounts are deactivated and services archived by tests; historical records are retained intentionally.

## External release gates

No public deployment, purchase, remote push or hosted Actions run occurred. Approved accounts, quoted costs, allocated domains and real HTTPS/cookie/WebSocket validation remain necessary. Provider backups/restore drills, monitoring, physical phone/TV checks and formal assistive-technology review remain external acceptance. Real operational data must be independently evaluated before trained-model promotion. Scope remains one organisation and one API replica; no distributed throughput guarantee is claimed.

## Continuation

Read this file and docs/production-readiness.md first. Use npm.cmd on Windows. Docker is the reproducible reference. Loopback/database/Docker commands and Git writes need escalated execution in this sandbox. Never expose .env or LOCAL_ACCESS.md. Run heavy browser/ML/restart checks sequentially. Host process IDs are transient; avoid polling accumulated dev logs. No subagents, public provisioning or purchases are authorised. Source changes are committed with meaningful messages; inspect git log/status for exact revisions. The next phase is an explicitly authorised hosted release, not further assembly by the product owner.
