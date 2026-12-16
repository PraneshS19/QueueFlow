# Final fictional college walkthrough

Captured from the real isolated API at http://127.0.0.1:8082 on 16 December 2026. The organisation is explicitly labelled **Willowbrook College · Fictional demo**. Thirty-five historical days and current queue states are real rows in a dedicated demonstration database, not operational customer history or hardcoded dashboard analytics.

The [manifest](manifest.json) covers all 22 production routes at 1440px desktop, 768px tablet and 390px mobile: 66 captures with control inventories and no document overflow. Contact sheets `review-01.png` through `review-11.png` cover the full matrix. Wide tables retain internal horizontal scrolling rather than shrinking operational text.

| Screen                               | Desktop                            | Mobile                            |
| ------------------------------------ | ---------------------------------- | --------------------------------- |
| Service chooser                      | [View](services-1440.png)          | [View](services-390.png)          |
| Private ticket                       | [View](ticket-1440.png)            | [View](ticket-390.png)            |
| Staff workspace                      | [View](staff-1440.png)             | [View](staff-390.png)             |
| Counter management                   | [View](admin-counters-1440.png)    | [View](admin-counters-390.png)    |
| Administrator overview               | [View](admin-1440.png)             | [View](admin-390.png)             |
| Recorded analytics                   | [View](admin-analytics-1440.png)   | [View](admin-analytics-390.png)   |
| ML comparison and populated forecast | [View](admin-predictions-1440.png) | [View](admin-predictions-390.png) |
| Public display                       | [View](display-1440.png)           | [View](display-390.png)           |

The mobile chooser uses shorter operational guidance and a compact heading. The populated ML forecast retains all 168 weekday/hour cells in a bounded keyboard-scrollable region, highest expected arrivals first. These refinements preserve the ticket mark, lavender surfaces, blue/lime/peach semantics and typography. See [additional viewport/keyboard/Axe evidence](../../../testing/release-visual-checks.json).

[Actual Chrome 200% browser zoom](../../release/services-browser-zoom-200.png) is measured independently from text scaling: Chrome tab zoom 2, viewport 713 CSS pixels in a 1442-pixel window, DPR 2.5 on this 125%-scaled Windows desktop, no document overflow. The verifier uses a disposable project-owned profile/extension; user browser settings are not changed. Native computer-use window ownership failed after recovery, so physical-device verification is not implied.

[Called mobile ticket](../../release/demo-called-mobile.png) and [specific demonstration acceptance](../../../testing/demo-workflow.json) cover a newly joined Fee payments visitor, occupied estimate, staff call/recall, completion, refresh and exactly one recorded analytics completion. Sound requires explicit consent; separate Chrome tests cover Web Audio behavior. Physical phone/QR, background/locked audio and waiting-room TV checks remain external gates.

Reproduce with `npm run demo:setup` and the [demo guide](../../../../DEMO_GUIDE.md). Screenshot runner variables are `E2E_BASE_URL`, `AUDIT_ENV_FILE=.demo/.env`, `AUDIT_SERVICE_ID=demo-service-0` and `AUDIT_STAGE=release-demo`. Generated access details, raw browser traces and private credentials must never be published.
