# QueueFlow

**Your time, back in your hands.**

A digital queue for college service centres: customers join without an account, staff operate owned counters, and administrators inspect recorded service activity. PostgreSQL transactions protect FIFO order; live notifications and recoverable sessions keep each visitor informed.

![Actual QueueFlow customer service selection](docs/design/audit/release-demo/services-1440.png)

Physical lines give visitors little visibility and staff little reliable history. QueueFlow provides configurable services, private digital tickets, occupied-counter waiting estimates, controlled service transitions and database-backed reporting. Its original perforated-ticket identity, lavender surfaces and restrained blue, lime and peach accents remain intact.

Local demonstration and engineering evidence are available; public deployment is **not authorised or performed**. See the [final report](FINAL_REPORT.md), [acceptance checklist](RELEASE_CHECKLIST.md) and [requirements traceability](REQUIREMENTS_TRACEABILITY.md). The final client-matched load matrix passed at 10/50/100/250 clients with zero unexpected errors. At 250, API P95 was about 10 seconds; prior amplified stress failures are retained. This repository makes no unconditional campus-capacity claim.

## Product capabilities

- Customer QR/direct entry, configurable service selection, private tickets, cancellation, explicit sound consent, call/recall reminders and refresh/reconnect recovery.
- Staff-owned counters, atomic call-next, recall, start, completion and no-show, live waiting lists and paginated history.
- Administrator service/counter/team management, settings, QR codes, safe CSV downloads, arrival-cohort analytics and clipped counter utilisation.
- Public waiting-room display without customer identities or private ticket credentials.
- PostgreSQL sessions, bcrypt, CSRF, role checks, rate limits and typed REST/Socket.IO contracts.
- Internal Flask inference with bounded deadlines and a mathematical fallback; chronological baseline/linear/random-forest/gradient-boosting experiments. **Synthetic models remain inactive for customers.**

## Technology

React 19, TypeScript 5.9, Vite 8, Tailwind 4, Radix/shadcn-style components, TanStack Query, React Router, React Hook Form, Zod, Recharts, Motion and Socket.IO Client. Express 5, Prisma 7/PostgreSQL 17 and PostgreSQL-backed Express sessions. Python 3.11, Flask 3.1, pandas 2.3, NumPy 2.3 and scikit-learn 1.7. Exact dependency versions are committed in lockfiles. Vitest/Supertest, Playwright/Axe and Pytest verify separate application layers.

## Screens from the real fictional demonstration

| Customer ticket                                                  | Staff workspace                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------- |
| ![Private ticket](docs/design/audit/release-demo/ticket-390.png) | ![Staff](docs/design/audit/release-demo/staff-1440.png) |

![Administrator recorded analytics](docs/design/audit/release-demo/admin-analytics-1440.png)

[Desktop/tablet/mobile matrix](docs/design/audit/release-demo/README.md), [design walkthrough](docs/design/walkthrough.md), and [actual 200% browser zoom](docs/design/release/services-browser-zoom-200.png). All new demonstration history is explicitly fictional, stored in a separate database, and used by the real API.

## System architecture

```mermaid
flowchart LR
  Visitor[Customer / staff / administrator] --> SPA[React SPA]
  SPA -->|REST and session cookie| API[Express modular monolith]
  API -->|Prisma and transactions| PG[(PostgreSQL)]
  API -->|Private keyed HTTP, deadline| ML[Flask inference]
  API -->|Public Socket.IO invalidation| SPA
  Trainer[Trusted offline training/evaluation] --> Artifacts[Versioned model artifacts]
  Artifacts --> ML
```

PostgreSQL owns queue order. API transitions commit before notifications; REST restores authoritative state after reconnect. Queue workflow is `WAITING → CALLED → SERVING → COMPLETED`, with cancellation from waiting and no-show from called. Counter ownership and service locks prevent competing operators from serving the same ticket.

## Database relationships

```mermaid
erDiagram
  Organisation ||--o{ User : employs
  Organisation ||--o{ Service : offers
  Service ||--o{ Counter : operates
  Service ||--o{ Queue : groups_by_day
  Queue ||--o{ Token : contains
  Token ||--o{ TokenEvent : records
  Token ||--o{ Prediction : estimates
  Counter ||--o{ CounterSession : records
  Counter o|--o{ Token : serves
  User ||--o{ CounterSession : operates
```

[Complete ER diagram](docs/database/er-diagram.md), [schema/invariants](docs/database/schema.md), [architecture and sequences](docs/architecture/overview.md), [nine academic diagrams](docs/academic/diagrams.md), and [OpenAPI](docs/api/openapi.json).

## Repeatable fictional college demonstration

```sh
npm ci
npm run demo:setup
npm run demo:start
```

Open http://127.0.0.1:8082. Generated credentials stay in ignored `.demo/ACCESS.md`. Five services, fictional colleagues and 35 days of recorded history are isolated from operational data. `npm run demo:reset` restores the presentation. The [demonstration guide](DEMO_GUIDE.md) walks through joining, opening a desk, calling/recalling, completion, analytics and research results. A physical QR scan requires a reachable authorised hostname; loopback is for same-computer review.

## Fresh-clone setup

Requirements: Node 24 LTS (24.11+), Python 3.11 and Docker Desktop/Engine. npm workspaces use one committed root lockfile. Docker must be running before setup.

```sh
npm ci
npm run setup
npm run dev
```

Setup creates local secrets, starts PostgreSQL, applies committed migrations, creates development users/services/closed counters, and writes local access details. It is repeatable and does not overwrite existing users' passwords or fabricate operational history. Sign in as staff and open a counter before joining its service. A plain `npm ci` also generates Prisma automatically.

The full application can alternatively run in containers:

```sh
docker compose up --build -d
```

Nginx serves the SPA on port 8080 and proxies REST/WebSockets. API and ML ports stay internal. Database and model volumes persist independently of container restarts. Do not delete volumes containing operational data.

## Commands

| Command                              | Purpose                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `npm ci`                             | Install locked workspaces and generate Prisma                           |
| `npm run setup`                      | Generate local environment, start database, migrate and seed            |
| `npm run dev`                        | Start Vite and Express together                                         |
| `npm run dev:web`                    | Vite at localhost:5173                                                  |
| `npm run dev:api`                    | Express/Socket.IO at localhost:4000                                     |
| `npm run build`                      | Strict TypeScript + production builds                                   |
| `npm run lint` / `npm run typecheck` | Static verification                                                     |
| `npm run test`                       | Contracts, HTTP client regression and real PostgreSQL integration tests |
| `npm run test:e2e`                   | Real lifecycle, realtime/reconnect/no-show and accessibility checks     |
| `npm run db:migrate`                 | Apply committed migrations                                              |
| `npm run db:seed`                    | Repeatable development provisioning                                     |
| `node scripts/verify-restart.mjs`    | Verify Docker API/database persistence and ML-outage fallback           |
| `npm run format`                     | Format repository code and documentation                                |

Database tests need the local PostgreSQL container. Browser tests need the app running, seeded users and the evaluation registered. Playwright Chromium is installed with `npx playwright install chromium`. Tests read generated review passwords from .env and never print them. `E2E_BASE_URL` targets another local deployment. `E2E_MODE=mock` selects the separate historical frontend prototype suite; the default suite uses the real API.

## Python development, training and evaluation

On Windows, the prepared isolated interpreter is `services/ml/.venv/Scripts/python.exe`; on Unix use `services/ml/.venv/bin/python`. Fresh environments use Python 3.11 and `services/ml/requirements.lock.txt` (Gunicorn is Linux-only).

```sh
npm run setup:ml
npm run dev:ml
npm run ml:prepare
npm run ml:test
```

The helpers create/use the isolated interpreter, install the Python lockfile, serve Flask, or generate/train/evaluate/register the synthetic experiment. Training and registration are trusted CLI operations, never public endpoints. Export deidentified real observations with `apps/api/src/jobs/export-training.ts`. Docker installs the Python environment automatically. No local ML setup is required for the full Docker stack or its supported baseline-only mode.

The recorded synthetic experiment selected random forest: test MAE **4.72 minutes** versus baseline **8.81 minutes**. These are synthetic test results, not operational accuracy. Synthetic artifacts remain inactive for real tickets. [Methodology](docs/machine-learning/methodology.md) and [comparison report and charts](docs/machine-learning/model-comparison.md), and [evaluation data](docs/machine-learning/evaluation.json) document the data, chronological split and limitations.

## Organisation

```text
apps/web/              React application, feature UI, gateways and mock adapter
apps/api/              Express modules, queue services, Prisma and integration tests
packages/contracts/    Shared Zod schemas, API types, events and queue invariants
services/ml/           Flask, simulation, training, evaluation and Pytest
tests/e2e/             Playwright workflows, accessibility and viewport evidence
docs/                  Architecture, database, design, API, ML and deployment guides
scripts/               Automated setup, OpenAPI export and restart verification
```

Mock mode is isolated behind a gateway and always labelled. Root setup defaults to `VITE_DATA_MODE=api`. Production refuses accidental mock builds unless explicitly opted in for a prototype preview. The final application uses PostgreSQL and actual recorded analytics.

## Verification and research evidence

[Release test evidence](docs/testing/release-results.json), [testing guide](docs/testing.md), [source-only clean installation](docs/testing/clean-install.md), [performance optimisation and capacity gates](docs/performance/optimisation-report.md), [ML final report and ten figures](docs/machine-learning/final-report.md), [executed notebook](services/ml/notebooks/queueflow-workflow.ipynb), [model card](docs/machine-learning/model-card.md), and [offline retraining/shadow evaluation](docs/machine-learning/retraining-guide.md).

The synthetic random forest held-out MAE is 4.7163 minutes, compared with 8.8138 for the baseline. It was selected on validation MAE, with a purged chronological split. Synthetic data cannot establish real-world accuracy; deployment starts with the mathematical baseline. Future observed evaluation remains offline until independently validated and explicitly promoted.

## Deployment and operational boundaries

Docker Compose is the verified local reference. Prepared hosting uses Vercel SPA → Render persistent Express/Socket.IO → Neon PostgreSQL, with private Render Flask. Use [.env.production.example](.env.production.example), [deployment instructions](docs/deployment/guide.md), [current cost options](docs/deployment/cost-options.md), [operations/recovery](docs/deployment/operations.md), `render.yaml` and the Vercel hostname configuration script. Never copy development accounts or filled secrets to production.

Single organisation and single API replica are the supported scope. Hosted HTTPS/session/WSS, provider backup restoration, monitoring, physical devices and a formal assistive-technology audit remain external release gates. The 250-client tail latency and sustained campus NAT headroom must be resolved or an approved lower pilot envelope established before broad campus rollout. GitHub Actions is prepared; no hosted run or public push is claimed.

Future work is measured campus load validation, real-data ML calibration, distributed fanout/limits if needed, and separately scoped appointments/multi-organisation support. No payment, SMS or priority-queue feature is implied.

[Academic report](docs/academic/README.md) · [Changelog](CHANGELOG.md) · [Engineering decisions](DECISIONS.md) · [Roadmap](ROADMAP.md) · [Continuation status](PROJECT_STATUS.md)
