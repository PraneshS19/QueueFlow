# Product refinement visual audit

Reviewed 15 December 2026. Original implementation: Git commit e56d7eb. Before captures record that implementation; after captures use the refined local application and real PostgreSQL records. Development verification traffic is not historical customer usage.

## Coverage

All 22 production routes were captured at desktop 1440px, tablet 768px and mobile 390px. The development component preview adds three captures: 69 after screenshots, all without document-level horizontal overflow. Wide operational tables scroll within their panels. The before matrix contains 66 production screenshots. Both manifests record route, width, origin, filename, overflow and control inventory: [before](before/manifest.json), [after](after/manifest.json).

All twelve after contact sheets were visually reviewed, alongside selected full-size captures and the baseline. Subsequent accessibility corrections preserve the layouts and improve profile naming and heatmap text contrast.

| Sheet                     | Screens at all three widths   |
| ------------------------- | ----------------------------- |
| [01](after/review-01.png) | Home, service selection       |
| [02](after/review-02.png) | Direct join, ticket           |
| [03](after/review-03.png) | Login, display                |
| [04](after/review-04.png) | Forbidden, error              |
| [05](after/review-05.png) | Not found, staff workspace    |
| [06](after/review-06.png) | Staff counters, queue         |
| [07](after/review-07.png) | History, overview             |
| [08](after/review-08.png) | Administrator queue, services |
| [09](after/review-09.png) | Counters, team                |
| [10](after/review-10.png) | Analytics, ML                 |
| [11](after/review-11.png) | QR codes, settings            |
| [12](after/review-12.png) | Component preview             |

## Changes reviewed

- Larger secondary text and navigation, 16px phone fields and restrained tactile shadows.
- Live overview brief linking actual waiting, counter and paused-service counts to workspaces.
- Wrapped ML provenance badges, constrained grids and long identifiers on phones.
- Scrollable compact sidebar at short desktop heights; Help and profile stay reachable.
- Clear teammate-owned counter choices, persisted desk selection and focused staff controls.
- Real lifecycle progress, consent-driven sound and reversible fullscreen with error feedback.
- Correct history totals/search, safe CSV exports, full IANA timezone choices and semantic headings/profile names.
- Primary text colour on heatmap cells maintains contrast as recorded arrival density grows.
- Dense service charts allocate a readable row per service within a scrollable panel; shortened axes preserve full names in tooltips.

The real browser control audit exercises Help, command navigation, mobile drawer, profile/sign-out, settings save/restore, CSV download, history paging/search, QR copy/print and 320px ML layout. Management tests exercise create/edit/retire dialogs; multi-user tests exercise actual queue transitions and ownership. Component keyboard and overlay states are tested separately in the labelled preview. This covers the tested paths, not every possible input permutation.

Reproduce captures with `node scripts/audit-screens.mjs`, setting `E2E_BASE_URL` to the local real deployment and optionally `AUDIT_DESIGN_SYSTEM_URL` to the component preview; generate contact sheets using `scripts/audit-contact-sheets.py`. Physical devices and formal assistive-technology review remain [release gates](../../production-readiness.md).
