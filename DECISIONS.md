# Engineering decisions

- npm workspaces with React frontend, Express monolith, shared Zod contracts, separate Flask service. This keeps deployment and code navigation feasible for one developer.
- Node 24.11 installed; pin compatible major versions and exact resolved releases in package manifests and npm lock. React 19, Vite 8, Tailwind 4 and shadcn Radix primitives; React Router 7 is a maintained conservative declarative choice. Prisma 7 uses its PostgreSQL driver adapter and explicit config.
- Frontend first: mock gateway with deterministic seeded data and local persistence. No simulated value is presented as operational history. Backend business logic begins only after rendered frontend review.
- Cookie sessions use PostgreSQL storage, session rotation and CSRF tokens. SameSite=Lax is intended for same-site deployments. Third-party cookie dependence is avoided.
- PostgreSQL owns queues. Serialised per-service transactions and idempotency keys prevent duplicate joins and double calls. Socket messages invalidate cache; REST restores full truth on reconnect.
- Minimal data collection: guest tickets need no name, phone or email. Private access credentials stay outside public displays and socket messages.
- Soft neumorphism is decorative. Borders, labels, focus rings and text preserve usability independently of shadows.
- Python 3.11 is installed. Pin pandas 2.3 / sklearn 1.7 rather than newer releases requiring newer interpreters. Gunicorn runs in Linux containers; Flask CLI is used on Windows.
- Docker Desktop's Linux engine was started and PostgreSQL/Compose were verified. The complete local container deployment is the reference for release checks.
- ML cannot claim real-world accuracy from synthetic experiments. Start with baseline and explicitly report insufficient historical data.

- Dependency verification found the Prisma CLI pinned Effect 3.20.0, affected by a regex advisory. A narrow root override selects Effect 3.22.1; React Hook Form resolver 5.2.2 supports Zod 4 without incompatible optional Effect 4 peers. Fresh npm installation and Linux container npm ci verified the resulting lock; audit is clean.
- Vercel documentation now describes native WebSockets on Fluid Compute. Retain the requested Render persistent API; the SPA sets its Socket.IO target explicitly. No outdated blanket Vercel limitation is assumed.
- Public token numbers continue across daily queues to avoid overnight collisions. Staff history is a separate paginated query across all dates and archived services.
- Campus users can share a NAT address. The API therefore combines a 3000/minute IP ceiling with 300/minute established-session/account limits and 10/minute guest join budgets; failed sign-ins retain an IP limit. A regression test verifies independent guests do not exhaust each other's join budget.
- The Vite build explicitly selects production semantics. Local API setup leaves NODE_ENV unset so a shared .env cannot enable development React code during release builds.
