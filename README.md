![QueueFlow wordmark and the real service-selection interface](docs/assets/queueflow-banner.png)

# QueueFlow — ML-Powered Digital Queue Management System

**Your time, back in your hands.**

[![Verify QueueFlow](https://github.com/PraneshS19/QueueFlow/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/PraneshS19/QueueFlow/actions/workflows/ci.yml) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6) ![Node.js](https://img.shields.io/badge/Node.js-24-43853D) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791)

[Product](#see-queueflow-in-use) · [Architecture](#system-architecture) · [ML evaluation](#synthetic-model-evaluation) · [Performance](#performance-benchmarks) · [Run locally](#local-installation) · [Documentation](docs/README.md)

QueueFlow gives visitors a digital place in line. Customers join a service, track their turn and see an estimated wait. Staff call the next customer from an assigned counter. Administrators configure services and use recorded events to understand demand, throughput and counter utilisation.

## The problem

A physical line gives customers little information about their wait and leaves service teams with limited activity records. QueueFlow makes the queue visible and records each transition while preserving first-in, first-out order within a service.

## How it works

1. **Join a service.** A customer opens a service link or scans its QR code, sees current availability and receives a private digital ticket.
2. **Wait for the call.** Live updates show position and estimated wait. The same browser can recover its ticket after a refresh or reconnect.
3. **Serve and review.** Staff call, recall, serve and complete tickets at their counters. Administrators review the resulting history and analytics.

### Key features

- Recoverable guest tickets, cancellation, optional call audio, and pause/closed-counter states.
- Counter ownership, transactional FIFO call-next, idempotent joins and explicit no-show handling.
- Role-gated service, counter and team management, time-zone-aware reporting and CSV export.
- Public queue display, scoped live updates and a mathematical wait estimate that runs without Flask.

## See QueueFlow in use

The screenshots show the local application with fictional data. [Full responsive walkthrough](docs/design/audit/release-demo/README.md).

![Customer service selection with the sticky service cards and wait summary](docs/assets/screenshots/customer-home.png)

| Customer ticket                                                                                        | Called to a counter                                                                             |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| ![Customer waiting ticket with live queue information](docs/design/audit/release-demo/ticket-1440.png) | ![Customer ticket showing the assigned counter](docs/design/screenshots/ticket-called-live.png) |
| [Mobile service selection](docs/assets/screenshots/mobile-experience.png)                              | [Public queue display](docs/design/audit/release-demo/display-1440.png)                         |

| Staff                                                                        | Administrator                                                                 |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Staff workspace](docs/design/audit/release-demo/staff-1440.png)             | [Admin overview](docs/design/audit/release-demo/admin-1440.png)               |
| [Counter management](docs/design/audit/release-demo/staff-counters-1440.png) | [Recorded analytics](docs/design/audit/release-demo/admin-analytics-1440.png) |
| [Waiting queue](docs/design/audit/release-demo/staff-queue-1440.png)         | [ML insights](docs/design/audit/release-demo/admin-predictions-1440.png)      |

## User roles

| Role           | Access                                                                  |
| -------------- | ----------------------------------------------------------------------- |
| Customer       | Choose a service, join, view or cancel a private ticket                 |
| Staff          | Operate assigned counters, transition tickets, review permitted history |
| Administrator  | Manage the service centre and review analytics, exports and ML evidence |
| Public display | See public call and counter information                                 |

## Technology stack

| Layer                    | Technology                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| Web                      | React, Vite, TypeScript, Tailwind, Radix/shadcn-style components, TanStack Query, Recharts |
| API and data             | Node.js, Express, Prisma, PostgreSQL, PostgreSQL-backed sessions, Socket.IO                |
| ML and research          | Python, Flask, pandas, NumPy, scikit-learn, Jupyter                                        |
| Verification and runtime | Vitest, Supertest, Pytest, Playwright, Axe, Docker Compose, GitHub Actions                 |

## System architecture

```mermaid
flowchart LR
  User[Customer, staff, admin, public display] --> Web[React SPA]
  Web -->|REST and session cookie| API[Express API]
  API -->|Versioned public updates| Web
  API -->|Prisma and transactions| PG[(PostgreSQL)]
  API -->|Bounded internal inference| ML[Flask]
  Offline[Offline simulation and evaluation] --> Registry[Reviewed model artifacts]
  Registry --> ML
```

The API owns authentication and queue transitions. Only committed changes produce notifications. Reconnection triggers an authoritative REST refresh. See the [system and sequence diagrams](docs/architecture/overview.md) and [academic diagrams](docs/academic/diagrams.md).

### Database design

Services own counters and dated queues. Tickets reference their queue and counter, lifecycle events preserve history, and counter sessions support utilisation reporting. See the [ER diagram](docs/database/er-diagram.md) and [schema and invariants](docs/database/schema.md).

### Queue engine

Transactions validate staff ownership and lock the service and relevant rows before changing queue state. Ticket issuance and call-next use idempotency keys. Same-service joins wait before pool checkout, and PostgreSQL remains authoritative across operations. Public reads share an anonymous projection, while private ticket details require the browser session. See the [API contract](docs/api/README.md) and [optimisation design](docs/performance/optimisation-report.md).

## Machine learning methodology

The offline pipeline generates labelled synthetic visits, derives features known at arrival, and predicts elapsed minutes from join to call. It trains on chronological partitions with boundary purging and selects a model on validation MAE. The operational baseline estimates from queue position, open/occupied counters and service duration. Operational tickets currently use that baseline. The API skips remote inference without an active observed model and bounds the inference deadline when applicable.

### Synthetic model evaluation

| Model                 | Test MAE (min) | Test RMSE (min) |     Test R² |
| --------------------- | -------------: | --------------: | ----------: |
| Mathematical baseline |         8.8138 |         20.1503 |     0.84547 |
| Linear regression     |        10.5150 |         14.7671 |     0.91701 |
| Random forest         |     **4.7163** |      **8.1196** | **0.97491** |
| Gradient boosting     |         5.9119 |          9.3836 |     0.96649 |

Random forest reduced held-out MAE by **46.5% on the synthetic experiment**. The values measure prediction error on simulated visits. Synthetic models stay inactive, and operational activation requires independently validated observed data. [Exact metrics](docs/machine-learning/evaluation.json) · [Methodology and figures](docs/machine-learning/final-report.md) · [Executed notebook](services/ml/notebooks/queueflow-workflow.ipynb).

<details>
<summary>Selected evaluation figures</summary>

[MAE](docs/machine-learning/final-figures/model-mae.png) · [RMSE](docs/machine-learning/final-figures/model-rmse.png) · [R²](docs/machine-learning/final-figures/model-r2.png) · [Actual versus predicted](docs/machine-learning/final-figures/actual-versus-predicted.png) · [Feature importance](docs/machine-learning/final-figures/feature-importance.png)

![Held-out MAE by model on synthetic data](docs/machine-learning/final-figures/model-mae.png)

</details>

## Performance benchmarks

| Local workload            |     API P95 | Passive Socket.IO P95 | Result                                     |
| ------------------------- | ----------: | --------------------: | ------------------------------------------ |
| 50 customers, 15 minutes  |      159 ms |                913 ms | 2,919 checks passed across 15,207 requests |
| 100 customers, two bursts |  741–899 ms |           1.03–1.09 s | Both passed                                |
| 250 customers, two bursts | 2.16–2.25 s |           1.54–1.61 s | API and error gates remain open            |

In the paired 250-customer case, API P95 fell **79.3%**, from 10.87 s to 2.25 s. The two final runs returned 939 and 946 HTTP 429s, and private ticket refresh P95 exceeded 6.8 s. SQL checks across 28 isolated databases found zero FIFO violations and duplicate counter assignments. [Benchmark method, environment and results](docs/performance/optimisation-report.md).

![QueueFlow paired local latency measurements](docs/performance/optimisation-latency.svg)

## Repository structure

| Path                 | Contents                                                  |
| -------------------- | --------------------------------------------------------- |
| `apps/web`           | React client and public display                           |
| `apps/api`           | Express API, Prisma schema and migrations                 |
| `packages/contracts` | Shared request, response and event contracts              |
| `services/ml`        | Flask inference, evaluation, training and notebook        |
| `tests` / `scripts`  | Browser tests, load harness, local setup and verification |
| `docs`               | Architecture, product evidence, research and operations   |

## Local installation

Install Node.js 24.11+, Git and Docker with Compose. Python 3.11 is needed for local ML development. Run from the repository root with Docker running.

```sh
npm ci
npm run setup
npm run dev
```

Open `http://localhost:5173`. Setup generates local secrets, starts PostgreSQL, migrates the schema and seeds development accounts. The generated credentials are listed in ignored `LOCAL_ACCESS.md`. Open a staff counter before joining that service. Optional Flask development commands are in the [installation guide](docs/installation.md).

### Docker setup

After `npm run setup` generates the local environment and seeds the database:

```sh
docker compose up --build -d --wait
```

Open `http://localhost:8080`. Nginx serves the web build and proxies the API and Socket.IO. The database and model volumes persist across restarts.

### Demonstration environment

```sh
npm run demo:setup
npm run demo:start
```

Open `http://127.0.0.1:8082` on the same machine. The isolated demo uses fictional services, staff and historical records. See the [demo guide](DEMO_GUIDE.md).

### Environment variables

Use [.env.example](.env.example) for development and [.env.production.example](.env.production.example) for production. The [configuration matrix](docs/installation.md#environment-configuration) describes database connections, session and inference secrets, proxy/cookie settings, Vite, seeding and provisioning.

### API documentation

The [REST and Socket.IO contract](docs/api/README.md) describes endpoints, cookies, access control and event payloads. The [OpenAPI specification](docs/api/openapi.json) covers REST.

### Automated testing

The performance-source record includes 26 TypeScript, 19 Python, 7 real-stack Chrome and 6 isolated preview Chrome tests. The final UI adds a preview regression for the sticky service cards. See [testing commands](docs/testing.md), [historical evidence](docs/testing/optimisation-regression.json), and the [GitHub workflow](.github/workflows/ci.yml) for the current suite.

## Deployment architecture

Docker Compose is the local reference. The [prepared hosting design](docs/deployment/guide.md) uses a Vercel SPA, persistent Express/Socket.IO on Render, Neon PostgreSQL and private Flask inference. The application has no public deployment.

### Known limitations

The supported scope is one organisation and one persistent API process. The 250-customer latency and error targets remain open. A campus pilot still needs hosted infrastructure, real network and physical-device validation. The 50-customer sustained local result is the initial pilot planning envelope.

### Future validation

Repeat the workload on the intended hosting and campus network. Collect governed real observations for offline model validation and test recovery, accessibility and physical devices before rollout.

## Documentation index

[Installation, design, architecture, database, testing, benchmark, deployment and research guides](docs/README.md).

## Author

Maintained by [PraneshS19](https://github.com/PraneshS19). See the commit history for engineering attribution. A project licence has yet to be selected.
