# Visual walkthrough

Final release walkthrough: [the isolated fictional college matrix](audit/release-demo/README.md), with actual database-backed history, compact mobile selection and bounded keyboard-scrollable forecasts. [Actual 200% Chrome zoom](release/services-browser-zoom-200.png) is separate from the historical text-scaling evidence below.

Latest independent-review evidence: [66 clean production captures](audit/review-fixes-clean/README.md), [recall reminder on mobile](review-fixes/ticket-recall-390.png) and [200% text](review-fixes/services-390-text-200.png). These supersede the older representative images below for the updated chooser, cohort labels and full-name analytics tables.

The refinement review adds [69 responsive captures and a page-by-page audit](audit/README.md). Review the updated [administrator overview](audit/after/admin-1440.png), [staff workspace](audit/after/staff-1440.png), [mobile ML comparison](audit/after/admin-predictions-390.png) and [settings](audit/after/admin-settings-390.png). These captures use the real local backend; wide data tables retain internal horizontal scrolling on phones.

QueueFlow uses a cool paper background, selective tactile surfaces, a deep purple primary action and dark text on pastel accents. Plus Jakarta Sans is bundled locally. The original ticket mark, perforated digital ticket and calm editorial headings form the product identity. Designs were inspected as rendered screenshots, not only compiled.

## Customer service selection

Customers choose among configurable services, see live queue length/counter capacity and join without an account. Paused or closed services explain their availability. On narrow phones the primary queue action stays at the bottom of the viewport. A QR panel provides direct mobile entry.

![Desktop service selection](screenshots/services-1440.png)

![320px mobile service selection](screenshots/services-320.png)

## Signature digital ticket

Large tabular token digits, perforation, position, wait estimate, queue progress and current serving token. The ticket is restored from a private server session after refresh. Called state emphasises the counter assignment. Optional sound requires an explicit user action.

![Real ticket at 390px](screenshots/ticket-live-390.png)

![Called to counter](screenshots/ticket-called-live.png)

## Staff workspace

A dominant current-customer panel changes its primary action through calling, starting and completion. A separate waiting list and activity feed preserve operational focus. Counter ownership and all transitions are enforced on the server.

![Staff workspace with real queue activity](screenshots/staff-live.png)

## Administrator analytics

Actual recorded traffic, waiting trends, completed activity, service distribution, utilisation, heatmap and prediction comparisons. The ML page labels synthetic evaluation results and leaves real forecasts in an honest insufficient-data state until supported by history.

![Recorded analytics](screenshots/analytics-live.png)

## Waiting-area display

Full-screen public view uses token numbers and counters without customer names. Upcoming tokens, organisation branding, local time, announcements and a scannable entry code complete the display.

![1920px public display](screenshots/display-1920.png)

Required viewport evidence is also saved for 375, 390, 768, 1024 and 1280 widths. Some service/display screenshots are from the explicitly labelled deterministic frontend preview; ticket, staff and analytics screenshots use real local API actions. They must not be represented as historical production usage. The local product is now in API mode.

Automated Axe checks cover WCAG A/AA contrast, naming and structure across major screens. Keyboard service selection uses arrow keys; dialogs use focus containment/Escape; navigation uses links with active state; mobile navigation is a modal drawer; motion honours reduced-motion preferences. A formal manual assistive-technology audit and actual deployed-TV/device review remain production acceptance activities.
