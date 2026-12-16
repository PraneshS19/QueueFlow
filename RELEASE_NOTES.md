# QueueFlow v1.0.0 — Digital Queue Management System

QueueFlow provides digital tickets for visitors, transactional FIFO service for staff and recorded operational analytics for administrators. A public display shows call information without exposing private ticket credentials.

- **Customer** — QR or direct service entry, live estimates, reconnect recovery, cancellation and opt-in call audio.
- **Staff** — owned counters, call-next, recall, serving, completion, no-shows and history.
- **Administrator** — management, time-zone-aware analytics, CSV export and ML evaluation views.

Run `npm ci`, `npm run setup` and `npm run dev` to start the local application. Node 24 and Docker Compose are required. The [installation guide](docs/installation.md) covers Docker and the fictional demo.

The stack uses React, TypeScript, Express, Prisma, PostgreSQL, Socket.IO, Flask and scikit-learn. The offline experiment uses synthetic arrivals and purged chronological splits. Random forest achieved held-out MAE of 4.7163 minutes against the mathematical baseline’s 8.8138 minutes. Operational estimates use the mathematical baseline. Synthetic model activation is disabled.

The recorded performance-source regression had 58 passes across TypeScript, Python and both Chrome modes. The release UI adds one browser regression. The 50-customer soak completed 2,919 checks at 159 ms API P95. Two 100-customer bursts met the proposed latency targets. At 250, the paired API tail improved 79.3% and shared-address throttling and private-ticket latency still kept the workload outside the acceptance envelope. [Benchmark report](docs/performance/optimisation-report.md).

This release is for local demonstration and portfolio review. There is no live hosted deployment. Before campus use, verify the selected infrastructure, campus NAT behaviour, devices, backups and monitoring. Evaluate observed data independently before considering a trained model for operational use.
