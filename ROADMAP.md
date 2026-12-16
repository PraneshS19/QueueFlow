# Roadmap

The original implementation/refinement milestones remain preserved. The final release preparation below adds measured capacity, isolated demonstration and clean-install evidence. Broad campus production use remains gated by the measured 250-client tail latency and actual hosted/device acceptance. Current verification is recorded in PROJECT_STATUS.md and FINAL_REPORT.md.

| Phase             | Milestone                                                                       | Completion criterion                                                                | State                                 |
| ----------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------- |
| 0–1               | Tools, compatibility, architecture, data model and scope                        | Documented stack, diagrams and repository structure                                 | Complete                              |
| 2–4               | Foundation, design research, interfaces and components                          | Responsive customer/staff/admin/display UI and labelled preview                     | Complete                              |
| 5–7               | Database, authentication, queue engine and realtime                             | Migrations, role security, concurrent FIFO and recovery tests                       | Complete                              |
| 8                 | ML simulation, evaluation, inference and forecasting                            | Chronological baseline comparison, provenance and safe fallback                     | Complete                              |
| 9                 | Full integration                                                                | Real API workflows and recorded analytics                                           | Complete                              |
| 10                | Automated and visual checks                                                     | Unit/integration/Python/browser/accessibility/viewport checks                       | Complete                              |
| 11                | Containers and deployment preparation                                           | Final container regression, documentation and initial commit                        | Complete                              |
| Refinement        | Independent visual, functional, ML and production review                        | All-route evidence, expanded regression, corrected findings and readiness report    | Complete                              |
| Final preparation | Research, fictional demo, source-only installation and current provider budgets | Reproducible notebook/figures, guarded demo, fresh install, reports and exact tests | Verified locally; external gates open |
| Capacity pilot    | Operational load at actual attendance and shared-NAT topology                   | Meet agreed latency targets or approve a measured lower pilot envelope              | Open gate                             |
| External release  | Vercel/Render/Neon provisioning                                                 | Explicit authorisation, account access, final domains and deployed acceptance       | Awaiting authorised deployment        |

Future enhancements: appointments, multiple organisations, notifications, priority policies, distributed API replicas and real-data model retraining. They are outside the college MVP; synthetic experiment accuracy never qualifies a model for operational activation.
