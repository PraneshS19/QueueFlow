# Release acceptance checklist

This is a local engineering release assessment, not authorisation to deploy. Final counts are in [structured results](docs/testing/release-results.json).

- [x] Preserve original Git history and operational data; work on `codex/final-release-preparation`.
- [x] Recheck the independent-review fixes against a fresh disposable PostgreSQL database.
- [x] All 26 TypeScript tests pass under database defaults UTC and Asia/Kolkata.
- [x] All 19 Python tests pass, including four offline shadow-evaluation regressions.
- [x] Source-only clean install: fresh npm dependencies, Prisma, migration/seed, tests, build, four containers and actual readiness checks.
- [x] Local k6 workloads at 10, 50, 100 and 250 clients executed with actual metrics and failures retained.
- [x] Direct database FIFO/uniqueness/session-coherence checks pass.
- [x] Dedicated fictional demo setup/start/reset verified; no automatic operational seeding.
- [x] Ten synthetic research figures and complete notebook execution; synthetic artifacts remain inactive.
- [x] Actual Chrome tab zoom factor 2 verified separately from text scaling.
- [x] Final source: 7/7 real Chrome and 6/6 preview scenarios, zero skips/flaky cases.
- [x] All 168 populated forecast cells: keyboard scrolling and zero Axe violations at desktop/tablet/mobile.
- [x] Nine active demo tokens fit 1920×1080; extra viewport widths verified.
- [x] API/PostgreSQL restart persistence and stopped-ML fallback verified; all 12 original/demo/clean containers healthy.
- [x] Current official provider configuration/cost documentation prepared; production environment example contains blank secrets.
- [x] Architecture, database, API, academic and recovery documentation maintained.

Final source verification, browser statistics, fresh Python-environment results, visual captures, privacy checks and commit evidence are recorded in the release results/report; historical passing runs remain separately dated.

## Gates before an operational campus release

- [ ] Agree a campus latency/error budget and pilot envelope; resolve the measured ~10-second API P95 at 250 or validate an approved lower attendance limit. Retain the earlier amplified-CSRF stress failure separately.
- [ ] Authorise provider accounts, hosting costs, hostnames and public repository publication/deployment.
- [ ] Verify actual hosted HTTPS, session cookie rotation, CSRF, proxy headers, WSS upgrades/reconnection and backups/restoration.
- [ ] Configure monitoring, alerts, operating ownership, retention and recovery objectives.
- [ ] Verify physical phone QR scanning, lock/background audio behavior, independent devices and the waiting-room television.
- [ ] Complete a formal assistive-technology review; automated Axe passing is not a full accessibility certification.
- [ ] Validate any proposed trained model on real observations before explicit activation. Synthetic evaluation never fulfils this gate.
- [ ] Run hosted GitHub Actions after authorised repository publication.
