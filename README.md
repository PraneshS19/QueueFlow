# QueueFlow

Latest engineering review: [fix decisions, exact test results and remaining release gates](docs/reviews/review-fixes.md). The candidate patch was checked and applied on `codex/review-fixes`; PostgreSQL reporting passes under UTC and Asia/Kolkata, and all seven real-backend scenarios pass in headed Windows Google Chrome. See the [operations and recovery runbook](docs/deployment/operations.md).

**Your time, back in your hands.** A digital queue management application for a college service centre, with guest tickets, secure staff workspaces, transactional FIFO queues, live updates and measured ML experiments.

The current workspace is assembled and running. Review the local app at **http://localhost:5173** or the complete Docker deployment at **http://localhost:8080**. Local review credentials are generated in the ignored [LOCAL_ACCESS.md](LOCAL_ACCESS.md). No production account or paid service has been provisioned.

## What works

- Anonymous service selection and private digital tickets; browser refresh, API restart and PostgreSQL restart recovery through PostgreSQL-backed sessions.
- Atomic, idempotent joining; independent service queues; multiple counters; counter ownership; explicit waiting/called/serving/completed/cancelled/no-show transitions.
- Staff call, recall, start, complete, no-show and pause/resume controls, live waiting lists and service history.
- Administrator service configuration/archival, counter configuration, team creation/roles/deactivation, organisation settings, QR codes and CSV export.
- Actual recorded daily/weekly traffic, waiting trends, service distribution, counter utilisation, arrival heatmaps and predicted-versus-actual comparisons.
- Socket.IO invalidation after database commits, reconnect resynchronisation, duplicate-event handling, offline notices and HTTP polling fallback.
- Internal Flask inference with deadline/schema checks and a local mathematical fallback. Honest insufficient-data forecasting states.
- Deterministic event simulation; chronological comparison of baseline, linear regression, random forest and gradient boosting; saved pipelines, metrics and synthetic/observed provenance.
- A custom lavender design system, original ticket mark, locally bundled typography, responsive layouts, reduced motion and tested WCAG AA contrast.

## Fresh-clone setup

Requirements: Node 24 LTS (24.11+), Python 3.11 and Docker Desktop/Engine. npm workspaces use one committed root lockfile. Docker must be running before setup.

```sh
npm install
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
| `npm install` / `npm ci`             | Install locked workspaces and generate Prisma                           |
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

## Review and continuation

- [Visual walkthrough and screenshots](docs/design/walkthrough.md)
- [Refinement audit and responsive screenshot matrix](docs/design/audit/README.md)
- [Production readiness review](docs/production-readiness.md)
- [ML comparison, leakage review and evaluation charts](docs/machine-learning/model-comparison.md)
- [Current status and verification evidence](PROJECT_STATUS.md)
- [Acceptance record and remaining external checks](docs/acceptance.md)
- [Architecture and diagrams](docs/architecture/overview.md)
- [Database invariants](docs/database/schema.md)
- [Entity relationship diagram](docs/database/er-diagram.md)
- [API reference](docs/api/README.md)
- [OpenAPI contract](docs/api/openapi.json), also served at `/api/v1/openapi.json`
- [Design references](docs/design/references.md) and [design tokens](docs/design/system.md)
- [Testing guide](docs/testing.md)
- [Hosted deployment guide](docs/deployment/guide.md)
- [Decisions](DECISIONS.md) and [roadmap](ROADMAP.md)

Public deployment requires account access, final hostnames and explicit approval. The Docker deployment is the verified reference. Production still needs provider-specific backup, monitoring, HTTPS and cross-device acceptance checks after provisioning.
