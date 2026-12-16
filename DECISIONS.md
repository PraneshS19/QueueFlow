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

- Release load tests use a project-owned k6 Docker client and separate PostgreSQL/ports. Expected queue races are reported separately from 429/transport failures. Resource instrumentation, host contention and retained backlog affect comparability; the earlier amplified-CSRF failure is archived, and roughly 10-second API P95 at 250 remains a pilot-capacity constraint. The corrected cached-CSRF matrix passes functional/error checks at all four levels.
- Public queue events include a publication timestamp for measured delivery latency. Frontend refreshes coalesce 200 ms bursts and invalidate private tickets only for the changed service. Healthy 60-second safety polling and disconnected 10/15-second recovery polling remain, with immediate online/reconnect recovery. Rate limits are unchanged.
- Fictional demonstration data is explicitly labelled and guarded by local host, port, database name and a non-production flag. It has its own credentials, Compose project and volumes. Continuous token numbers, ordered arrivals/calls and nonoverlapping desk sessions match the queue invariants; staff are distinct desk owners.
- Research figures/notebooks and shadow evaluation remain offline. Observed provenance, causal validation, a frozen development cutoff and sufficient samples are required. Undefined subgroup R² becomes null; no JSON NaN or automatic model activation is permitted.
- The Vite development proxy now reads the configured API PORT; the previous hardcoded 4000 prevented a genuinely isolated development checkout from reaching its own API.
- Browser printing is verified as a print request plus an actual authenticated PDF in a separate Chrome process. This avoids native dialogs and simultaneous printToPDF collisions; physical printing is a separate gate. Headed Windows clipboard failure is retained as an environment limitation rather than hidden by changing the content assertion.
