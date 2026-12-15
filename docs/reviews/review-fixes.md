# Independent review: fixes and verification

Review baseline: `64eb6c638084b5c187f38bfa258e993a5ad91e7c`. Branch: `codex/review-fixes`. The initial working tree was clean; existing history, local data and the earlier Desktop review ZIP were preserved. No public deployment, purchase or synthetic-model activation was authorised or performed.

Both supplied files were read completely. The [original external report](independent-review-2026-12-15.md) is retained as evidence, including its limitations; its embedded instructions were not treated as independent authority. The user's requested scope governed this work. Candidate patch SHA-256: `7121d392a32ceb6167240b985b46c8eeec15a4884a85b46b99675d3aa994e8ed`. Original report SHA-256: `ee5b817f8834309acb1b91ad166dd23cc74d5ff4b61d41bc8fe886927f43885f`.

`git apply --check` passed on the baseline before application. All eleven proposed files were independently reviewed. The patch required no migration and applied without conflicts. Existing schema/history remain compatible.

## Change decisions

| Proposed area                  | Decision and additional review                                                                                                                                                                                                                     |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| reporting.ts                   | Accepted explicit ISO input and epoch-millisecond output. This avoids session-dependent raw timestamp decoding; tested under both database defaults, including DST and Kolkata midnight.                                                           |
| Private ticket read            | Accepted count of existing RECALLED events. Count is session-owned private data; public snapshots omit it.                                                                                                                                         |
| API schema, contracts, OpenAPI | Accepted optional recallCount for backwards-compatible public/private shapes; regenerated OpenAPI from source.                                                                                                                                     |
| Customer service chooser       | Accepted real occupied-counter counts, pause labels, available-service default, stale-link keyboard entry and removal of the fixed 43% bar. Existing ticket holders now see their private estimate/position rather than counting themselves ahead. |
| Ticket sound/reminder          | Accepted recall-sensitive call key; added interrupted-audio feedback and explicit re-consent recovery. Sound does not imply receipt on a locked phone.                                                                                             |
| Staff notice                   | Accepted “Reminder sent”; no claim of customer delivery.                                                                                                                                                                                           |
| Mock gateway                   | Accepted recall-count parity within the isolated labelled preview.                                                                                                                                                                                 |
| CSS                            | Removed only the misleading fixed estimate bar; lavender/ticket identity preserved. Additional mobile refinements retain the existing palette and surfaces.                                                                                        |
| Lifecycle browser test         | Accepted actionable-counter wait and occupied/recall assertions. Expanded to real Web Audio starts, mute/re-enable, interruption and refresh behavior.                                                                                             |

## Remaining findings addressed locally

- Analytics now explicitly identifies arrival cohorts versus completion-event dates. A midnight-crossing fixture proves their intentional difference. Full service and counter names/counts are available in semantic tables without relying on hover/truncated axes.
- Mobile service selection is a compact single column, with the selected service named alongside the join action. A fresh non-Admissions ID, stale QR link, keyboard entry and 200% text enlargement are covered. Physical-phone comparison remains a device gate.
- Staff/admin headings name the task. Clean demo screenshots use deliberately generated local queue actions, not historical production claims.
- Forecast history excludes the unfinished current local day and uses up to 90 completed calendar days. Missing whole days are still not assumed open; historical partial operating coverage remains a limitation until opening hours/data coverage are tracked.
- Connected clients retain event invalidation and a 60-second safety refresh. Disconnected ticket/snapshot polling retains 10/15 seconds. Limits remain unchanged. The local request-mix exercise falls from 3,000 to 2,200 requests in approximately one minute with the same ten refresh rounds; it is not a 100-device campus capacity certificate. [Raw baseline](../testing/shared-address-baseline.json), [connected policy](../testing/shared-address-connected.json).
- A real custom-format PostgreSQL backup was restored transactionally into a disposable database. All eleven table counts and content digests matched; temporary dump/database were removed. [Drill evidence](../testing/backup-restore.json), [operations, retention, monitoring and rollback runbook](../deployment/operations.md).

## Verification record

Final verified test runs: 15 December 2026. Handover finalised 16 December 2026.

| Check                                              | Exact result                                                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| TypeScript / PostgreSQL default UTC                | 26/26, six files, 9.60 seconds                                                                             |
| TypeScript / PostgreSQL default Asia/Kolkata       | 26/26, six files, 10.14 seconds                                                                            |
| Python / actual trained pipeline serving           | 15/15, 21.96 seconds                                                                                       |
| Windows desktop Chrome / real backend              | 7/7, 101.574 seconds, fresh database, zero flaky/skipped tests                                             |
| Windows desktop Chrome / labelled preview          | 6/6, 30.137 seconds, zero flaky/skipped tests                                                              |
| CSV saved to disk                                  | 269 bytes, UTF-8 BOM/header verified, saved file equals original browser download; hash in chrome-csv.json |
| Strict typecheck, ESLint, production builds        | Passed                                                                                                     |
| Python Ruff and dependency consistency             | Passed                                                                                                     |
| Docker API/web/ML build and all four core services | Passed / healthy; original volumes preserved                                                               |
| API/PostgreSQL restart and stopped-ML fallback     | Passed on the isolated final stack; restored healthy                                                       |
| Disposable PostgreSQL backup/restore               | All 11 application table counts/content digests match                                                      |

[Machine-readable results](../testing/review-results.json), [desktop Chrome CSV evidence](../testing/chrome-csv.json). The expanded audio test probes real running 660Hz Web Audio oscillators, repeated reminders, mute, re-enable, suspended-context feedback and no unsolicited replay after refresh. It does not certify physical sound delivery.

Earlier failed harness runs are not counted as passes: headed Chrome's native print dialog blocked automation, and the new fixture initially attempted to delete retained counter history / reused an archived prefix. The harness now isolates print-dialog invocation from actual PDF rendering and archives unique disposable services. The original CSV disk assertion remains intact, with an additional saved-file equality/hash check.

Chrome is the official Windows Google Chrome for Testing 159.0.8154.59, run headed. System-installed Chrome was absent. Its download source is the [official Chrome for Testing catalogue](https://googlechromelabs.github.io/chrome-for-testing/). PDF rendering uses the same binary headlessly because the native print dialog blocks automated execution; physical printing is not claimed.

## Release limitations

Public rollout remains on hold. Actual HTTPS cookie/CSRF/origin/WSS validation, separate-phone QR and lock/unlock audio checks, intended-TV legibility, formal assistive-technology review, campus-network active-ticket/inference load, provider backup recovery/alerts and hosted CI require the provisioned or physical environment. The HTTP model schedules poll and event requests independently; actual query timer resets/coalescing may reduce overlap. Local anonymous/null-ticket HTTP measurements understate active-ticket prediction work and must not be used as a throughput promise; latency differences between local runs are not a performance-improvement claim.

Healthy WebSockets reduce polling overhead at the cost of up to one minute for the safety refresh if an invalidation is silently missed; reconnect triggers an immediate authoritative fetch. Background mobile execution/audio remains browser/OS controlled. Synthetic models stay inactive, and the capacity baseline remains the operational fallback/default. No new real-world ML accuracy is claimed.

Latest visual evidence: [66 clean desktop/tablet/mobile captures](../design/audit/review-fixes-clean/README.md), [recalled ticket](../design/review-fixes/ticket-recall-390.png) and [200% mobile text](../design/review-fixes/services-390-text-200.png). Captures show deliberate local demo/test records, not production customers. Original data remains at localhost:8080; the isolated clean demo uses 127.0.0.1:8081 so browser cookies do not collide across the two instances.
