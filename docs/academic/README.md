# Academic documentation index

[Project report](project-report.md) covers the abstract, introduction, problem, existing/proposed systems, objectives, scope, functional/non-functional requirements, hardware/software, feasibility, architecture/database, module descriptions, queue algorithm, ML, implementation, testing, results/discussion, conclusion, future work and references.

[Implemented diagrams](diagrams.md) includes use cases, domain classes, ER, activity, sequence, data flow levels 0/1, deployment and ML pipeline. The detailed ER and schema remain authoritative. Final release results will supplement, rather than silently overwrite, the dated independent-review evidence.

All nine definitions were parsed and rendered to standalone SVG/PNG; [render evidence](figures/manifest.json) records each export. The figures use the implemented data model and workflows. The hosted deployment figure is a prepared target, not deployed infrastructure.

For optional regeneration, install the pinned renderer only under ignored tooling with `npm install --prefix .verification/diagram-tooling --no-audit --no-fund --save-exact mermaid@12.4.1`, then run `node docs/academic/render.mjs` from the repository root. It uses the same Playwright Chromium or `E2E_EXECUTABLE_PATH` as browser acceptance. This is documentation tooling and adds no application dependency. The [official Mermaid documentation](https://mermaid.js.org/intro/) describes its diagram syntax and runtime support.
