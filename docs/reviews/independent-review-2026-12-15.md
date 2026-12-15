# QueueFlow | Independent engineering review

15 December 2026 · Source snapshot 64eb6c6

**Decision — suitable for a local portfolio demo. Hold public rollout.** Apply the candidate changes in a review branch, rerun the full browser suite in a normal desktop environment, and complete the hosted and device checks below. Keep the capacity estimate active while collecting operational data.

Reviewed revision `64eb6c638084b5c187f38bfa258e993a5ad91e7c`. All 331 payload files matched the supplied SHA-256 manifest. ZIP integrity checks passed. This verifies agreement with the manifest. The snapshot excludes Git history, so commit provenance and working-tree status could not be independently checked.

## What the system demonstrates

The project is a working single-organisation queue system. Its strongest engineering evidence is the five-visitor, two-staff test, which passed in this review. It exercises FIFO, counter ownership and reconnection against the actual API. The service row lock, guest lock and transactional state changes are easy to follow. PostgreSQL owns queue state. Socket.IO prompts clients to fetch authoritative data again after changes. Keeping the Python model service separate lets the core application continue on the capacity estimate.

The strongest portfolio story is a staff member calling a customer while the customer is disconnected. Reconnect, recover the same ticket, complete the visit and show the resulting analytics. Label the ML comparison as a synthetic experiment.

## Independent checks

| Check | Uploaded implementation | Candidate changes |
| --- | --- | --- |
| Production build, typecheck and ESLint | Passed | Passed with API mode build |
| TypeScript, PostgreSQL 17 using UTC | 25/25 | 25/25 |
| TypeScript, same server using Asia/Kolkata | 24/25 | 25/25 |
| Python with pinned requirements | 15/15 | Python unchanged |
| Preview browser tests | 6/6 | 6/6 |
| Browser tests with actual API | 3/5 on a fresh database | Four scenarios passed across reruns. The fifth passed with an in-memory CSV check in place of reading the downloaded file. Disk download remains unverified. |

**Method.** Node 24.24, Python 3.12, isolated PostgreSQL 17, Express, Vite, Flask and Playwright with an alternate Chromium executable. The standard Playwright browser download was blocked. I started the services directly because Docker was unavailable. The original browser lifecycle timed out before reaching the model screen. For the corrected lifecycle run I registered the supplied inactive model metadata as required by the project CI. A separate minimal CSV download also failed in this Chromium environment. I verified the proposed filename, in-memory CSV header and the rest of that scenario separately. The standard disk-download assertion is preserved in the deliverable. I did not rerun Docker restart, hosted networking, physical-device or load acceptance. The uploaded evidence and my reruns are different runs.

## Findings addressed by QueueFlow-Fixes.patch

1. **Daily reporting boundaries.** In `apps/api/src/lib/reporting.ts`, New York midnight on 9 March 2026 came back as 09:30 UTC instead of 04:00 UTC when the database timezone was Asia/Kolkata. This dropped the expected utilisation row. The fix passes an ISO timestamp and returns epoch milliseconds. The same test now reports 60 open minutes, 30 busy minutes and 50% utilisation under both database settings.
2. **Wait estimates before joining.** Both customer previews supplied zero busy counters. With one occupied desk, a six-minute service and nobody waiting, the preview showed zero while the baseline after joining was three minutes. The preview now counts occupied open desks, identifies a pause, and drops a decorative bar that always showed 43%. The browser test checks the three-minute example.
3. **Recall feedback.** The server recorded a recall but the ticket stayed called, so the old transition listener could not surface a repeated call. The patch adds a private ticket recall count based on existing events, visible reminder text and a new trigger for opted-in sound. Staff see a send confirmation without claiming the customer received it. The visible reminder passed a two-browser check. Physical audio delivery still needs device testing.
4. **Service selection.** A hardcoded Admissions ID could leave every service outside keyboard tab order at a fresh organisation. The updated page defaults to an available service when possible, keeps explicit QR selection, and provides a keyboard entry point for stale links.
5. **Test reliability.** The original lifecycle test checked the Open counter button before the staff workspace finished rendering. The trace showed the check, no click, and a closed counter. The revised test waits for an actionable counter state before joining and also checks the new recall and occupancy behaviour.

## UI review

I inspected representative desktop and mobile captures of the service chooser, digital pass, staff workspace, admin overview, analytics, predictions and public display. The archive includes 69 route-and-width captures. I did not manually score every capture.

- Keep the lavender ticket silhouette, oversized token number, restrained lime availability markers and prominent purple staff action. They make the key actions easy to recognise across roles.
- The 390 px service screen gives a lot of height to the headline and uses two narrow columns. On a physical phone, compare a single-column compact service list and a bottom action that names the selected service. Check the last card at 200% text size.
- The staff and admin headings sometimes obscure the task. Try “Next in line” and “Today’s queue” in place of “A friendly face, soon” and “A calmer campus, at a glance”.
- The analytics capture contains several indistinguishable truncated service names. Show full names on focus and provide a small data table. Use a clean demo dataset for screenshots so test service names do not dominate the presentation.

## Open items before a pilot

| Priority | Action and acceptance evidence |
| --- | --- |
| High | Verify a real CSV file saves and opens using the original Playwright test on desktop Chrome. Repeat from a fresh database with the full CI setup. |
| High | On the chosen HTTPS hosts verify sign-in, sign-out, cookies, CSRF, allowed origins, WSS upgrade and reconnection. Scan a QR code from a separate phone. Confirm a call and recall after locking and reopening the phone. Check legibility on the intended waiting-room display. |
| High | Test the campus network with realistic concurrent visitors. All clients currently refetch on each global queue update. With 100 foreground visitors on both 10- and 15-second polling intervals, polling alone implies about 1,000 requests per minute. Ten spaced events could add about 2,000 more before retries or staff traffic, near the configured 3,000-per-IP ceiling under a shared address. This is an estimate. Measure latency, 429 responses and database load before changing limits. |
| Medium | Clarify historical completion counts. The analytics service assigns completed tickets to their arrival day while the overview counts completion events on the completion day. Label the cohort explicitly or align both reports. Add a midnight-crossing fixture. |
| Medium | Establish restore, monitoring, retention and rollback procedures. Test recovery from a backup. Limit the initial deployment to one organisation and one API instance unless cross-instance notification delivery is implemented. |

## Machine learning judgement

The included simulation and training test produced approximately 4.72 minutes of random-forest mean absolute error versus 8.81 minutes for the baseline, an improvement of about 46.5% on synthetic observations. Small differences from the archived numbers appeared beyond two decimal places. This experiment demonstrates model training and evaluation. It does not measure real customer waiting-time reduction.

Keep the model inactive. Before promotion, compare forecasts and observed waits on a later real period, separate results by service and load, document cancellations, and measure the error of refreshed estimates separately from the original joining estimate. A model trained on time from joining to first call needs separate evidence for predicting remaining time midway through a wait. The seasonal forecast is conditional on dates with activity. Partial days can depress estimates because unobserved hours are filled with zeros. Exclude unfinished periods or track actual opening hours before staffing decisions.

## Applying the optional patch

The review ZIP is unchanged. The patch targets the listed revision, touches 11 files and needs no database migration. Its applicability was checked against clean source extracted from the ZIP. Give the patch to the coding agent with this instruction.

> Work in a new review branch from the reviewed QueueFlow revision. Check the working tree first and preserve unrelated work. Run git apply --check on QueueFlow-Fixes.patch, inspect the diff, then apply it if compatible. Run the documented CI setup with PostgreSQL 17, repeat the TypeScript suite with UTC and Asia/Kolkata database timezones, and run the full browser suites with the original CSV disk assertion. Register the inactive synthetic metadata for the demo fixture. Report exact failures. Keep synthetic models inactive and do not publish, buy hosting or alter production data.
