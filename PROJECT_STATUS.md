# QueueFlow project status

## Customer demo navigation and service picker

The desktop navigation opens on hover or keyboard focus, and the mobile drawer slides in and restores focus when dismissed. Live service cards now pin in a staggered stack as the page scrolls, with pointer hover feedback and a static list for reduced motion. The duplicate college labels, sidebar counter, service count and two customer-page callouts were removed.

## Performance follow-up

On `codex/performance-optimisation`, the same local burst workload passes the proposed API and Socket.IO P95 targets at up to 100 customers across two runs. A 15-minute run with 50 customers also passed all latency and error gates. The application changes at `44c93fd` passed TypeScript, Python, both Chrome suites, static checks and the production build. The 250-client case still fails its API latency and zero-error gates. [Benchmarks, pilot recommendation and regression results](docs/performance/optimisation-report.md).

## Original release milestone

Finalised 16 December 2026 (Asia/Kolkata). Branch: `codex/final-release-preparation`. Verified application source: `6875ab57cf127d079337c1654b0726232a99677d`; handover documentation follows in a separate commit. Baseline `da67002` and all earlier implementation/review commits are preserved. The original Desktop review ZIP is unchanged and is not the latest release evidence.

**Readiness:** demonstration-ready and deployment-prepared locally. Broad campus rollout requires agreed response-time/capacity targets and actual hosted/device acceptance. No public push/deployment, paid provisioning or synthetic-model activation occurred.

## Completed milestones

- Rechecked independent-review timezone, occupancy, FIFO, recall/audio, recovery, session, CSV and fallback behavior against disposable databases and actual Chrome.
- Reduced event amplification with 200 ms coalescing and service-aware private-ticket refresh; retained immediate reconnect recovery and disconnected polling.
- Preserved the visual identity; compacted mobile chooser guidance, bounded/sorted all 168 forecast cells, corrected populated contrast, enabled keyboard table scrolling and fitted nine active demo tokens on 1080p without hiding any.
- Added guarded isolated demo setup/start/reset with five services, fifteen counters, distinct fictional staff, 35 historical days, continuous token numbers, ordered arrival/call times and nonoverlapping desk sessions.
- Generated ten PNG/SVG research figures, executed the complete isolated notebook, documented baseline/three-model evaluation and implemented offline-only observed-data shadow comparison. Synthetic registry entries remain inactive in original, demo and clean-install environments.
- Executed client-matched k6 cases at 10/50/100/250 clients with concurrent counter operations and actual CPU/RAM/database/event measurements. Preserved earlier failures and harness differences.
- Verified a source-only copy with fresh npm/Python environments, Prisma/migrations/provisioning, production builds, development proxy, tests and four healthy Docker services. API port configuration now works in an isolated development checkout.
- Completed actual API/PostgreSQL restart persistence and deadline-bounded stopped-ML fallback on the clean stack. Original, demo and clean stacks are healthy.
- Prepared final README, academic report/nine diagrams, API/ER/architecture documentation, current provider budgets, production secret template, operations/recovery runbooks, checklist and traceability.

## Exact verification

| Check                                      | Result                                                                                                             |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| TypeScript/PostgreSQL default UTC          | 26/26, 6 files, 38.63 s                                                                                            |
| TypeScript/PostgreSQL default Asia/Kolkata | 26/26, 6 files, 44.69 s                                                                                            |
| Final frozen-source TypeScript suite       | 26/26, 6 files, 15.67 s                                                                                            |
| Final Python suite                         | 19/19, 40.04 s                                                                                                     |
| Fresh Python checkout suite                | 19/19, 234.29 s; training/inactive registration and pip check passed                                               |
| Real API Chrome                            | 7/7, 136.43 s; zero skips/flaky cases                                                                              |
| Labelled preview Chrome                    | 6/6, 80.18 s; zero skips/flaky cases                                                                               |
| Static/dependency/build checks             | Strict typecheck, ESLint, Ruff, production builds and pip compatibility passed; npm audit zero vulnerabilities     |
| Populated forecast                         | All 168 cells retained, keyboard scroll and zero Axe violations at 1440/768/390                                    |
| Visual evidence                            | 22 routes × 3 widths = 66 real captures; additional 320/375/1024/1280/1920 captures and actual Chrome zoom 2       |
| Display                                    | Nine active demo tokens fit measured 1920×1080 viewport                                                            |
| Docker                                     | All 12 original/demo/clean-install containers healthy after rebuild/recovery                                       |
| Load                                       | 10/50/100/250 functional/error checks pass; zero unexpected customer HTTP and worker errors                        |
| Queue invariants                           | 1179 retained benchmark records; zero FIFO, duplicate desk/number or session-overlap violations                    |
| Demo invariants                            | 4126 fictional records at final check; all four invariant counts zero                                              |
| Privacy                                    | Git-visible release text checked against generated local secrets, sensitive filenames and UTF-8; no matches/errors |

[Structured results](docs/testing/release-results.json), [load report](docs/performance/performance-report.md), [final assessment](FINAL_REPORT.md), [checklist](RELEASE_CHECKLIST.md) and [traceability](REQUIREMENTS_TRACEABILITY.md) are the authoritative handover evidence.

## Review locations and private state

- Original full stack: http://localhost:8080. Existing data and local accounts are preserved; `LOCAL_ACCESS.md` remains ignored.
- Fictional presentation: http://127.0.0.1:8082. Generated credentials: ignored `.demo/ACCESS.md`. Seed contains 4,121 records; subsequent real presentation/audit actions add explicitly fictional records. See DEMO_GUIDE.md.
- Clean installation: http://127.0.0.1:8084, database loopback 55435; private source-only copy and logs remain under ignored `.verification/clean-install`.
- Disposable rate/load project on 8083/55434 is stopped after measurement; its volumes/evidence are preserved. Review PostgreSQL on 55432 remains available for disposable tests; review API/web/ML remain paused.
- Never publish `.env`, `.demo`, `.performance`, local access files, raw Playwright reports/traces, generated CSVs, datasets, model binaries, caches or database dumps. Raw browser reports can include password-fill values. Safe aggregates/screenshots only are committed.

## Remaining external and capacity gates

The original release recorded 9,998.99 ms API P95 and 9,433.75 ms event-handler P95 at 250 clients. Use the newer performance follow-up for capacity decisions. An approved pilot still needs verification with the chosen infrastructure and actual campus NAT behaviour. The archived amplified-CSRF failure remains available for comparison.

Headed Windows Chrome reproduced empty clipboard reads on a focused blank page; headless Chrome passed the same assertion. Actual headed CSV saving passed before that check. The content assertion was retained. Print invocation and real authenticated PDF are tested separately; native printing is not claimed. Native computer-use window binding also failed after recovery, so native tab zoom was verified through a disposable Chrome profile and actual tab API instead.

Provider accounts/cost approval, allocated domains, hosted HTTPS/session/WSS, hosted CI, monitoring/alerts, backup restoration/recovery objectives, physical QR/phone/background-audio/TV and formal assistive-technology acceptance remain open. Always keep synthetic models inactive; only independently validated observed artifacts may be promoted. Multi-organisation signup and distributed API replicas remain outside the implemented MVP.

No further source assembly or manual implementation is required for local review. Future work starts from this verified source and the explicit release gates, not from old temporary checkpoints.
