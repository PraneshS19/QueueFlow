# QueueFlow architecture

MVP: one configurable college service centre; five services; guest tickets; staff counters; administrator management and operational analytics; public display; persistent FIFO; baseline estimates with optional ML. No appointments, payments, SMS, priority queues, multi-tenant signup or horizontal API scaling in v1.

The application is a modular monolith. Express owns all permissions and persistence. Python only provides inference. Browser components depend on a typed gateway, allowing deterministic mock development independently of the database. Mock mode is explicitly labelled and must never be enabled in a public production build.

```mermaid
flowchart LR
  Browser[React / Vite] -->|REST + session cookie| API[Express modular monolith]
  Browser <-->|Socket.IO public views and change notifications| API
  API --> Prisma --> DB[(PostgreSQL)]
  API -->|internal HTTP, deadline| ML[Flask inference]
  ML --> Model[Versioned joblib pipeline]
  Train[Offline training / evaluation] --> Model
  DB -->|deidentified export| Train
```

```mermaid
erDiagram
  Organisation ||--o{ Service : offers
  Organisation ||--o{ User : employs
  Service ||--o{ Counter : supports
  Service ||--o{ Queue : schedules
  Queue ||--o{ Token : issues
  Counter ||--o{ Token : serves
  Token ||--o{ TokenEvent : records
  Counter ||--o{ CounterSession : logs
  User ||--o{ CounterSession : operates
  Token ||--o{ Prediction : receives
  ModelVersion ||--o{ Prediction : generates
```

Session uses the connect-pg-simple table. Each Queue has a unique (serviceId, day) and incrementing sequence, serialised by a PostgreSQL transaction. Public token numbers are separate from private, random ticket credentials. Timestamps are UTC; organisation timezone determines the date boundary. Only one active token per counter. Counter ownership is enforced by staff identity.

```mermaid
flowchart LR
  Scan[Scan service QR] --> Select[Choose service] --> Join[Join anonymously]
  Join --> Ticket[Recoverable private ticket] --> Wait[Track queue] --> Called[Go to assigned counter] --> Done[Complete]
```

```mermaid
flowchart LR
  Login[Staff login] --> Open[Open assigned counter] --> Call[Call next atomically]
  Call --> Arrive{Customer arrives?}
  Arrive -->|yes| Start[Start service] --> Complete[Complete service] --> Call
  Arrive -->|no| Recall[Recall or mark no show] --> Call
```

```mermaid
stateDiagram-v2
  [*] --> WAITING
  WAITING --> CALLED
  WAITING --> CANCELLED
  CALLED --> SERVING
  CALLED --> NO_SHOW
  SERVING --> COMPLETED
```

Recall leaves CALLED unchanged and appends an event. A counter with an active customer cannot close or pause. Service pause blocks joins and new calls, but permits completion of existing service. No-show requires explicit confirmation; rejoining issues a new place.

```mermaid
sequenceDiagram
  Browser->>API: GET CSRF token (session cookie)
  Browser->>API: POST login + CSRF
  API->>DB: Find user and verify bcrypt hash
  API->>API: Regenerate session
  API->>DB: Persist new session
  API-->>Browser: User + rotated CSRF
  Browser->>API: Protected request + cookie + CSRF
  API->>API: Validate role and resource ownership
```

```mermaid
sequenceDiagram
  Staff->>API: Queue action
  API->>DB: Transaction + row lock + event log
  DB-->>API: Commit
  API-->>Socket: Coalesce changes by service and compute public projection
  Socket-->>Browser: queue:view (public snapshot and affected services)
  Browser->>Browser: Update public cache
  Browser->>API: Refresh affected private ticket or authorised staff state
```

The API invalidates its short-lived public snapshot after a queue change. Negotiated clients receive grouped public projections. Legacy clients receive revision-based notifications and re-fetch. Socket reconnection triggers an authoritative REST refresh. Same-service joins wait before checking out a database connection and still acquire PostgreSQL locks inside the allocation transaction.

```mermaid
flowchart LR
  Sim[Event simulation / actual export] --> Split[Chronological train / validation / test]
  Split --> Fit[Baseline + linear + forest + gradient boosting]
  Fit --> Select[Select on validation MAE]
  Select --> Test[Report untouched test MAE / RMSE / R²]
  Test --> Save[Pipeline + metadata]
  Save --> Inference[Internal Flask]
  Inference -->|unavailable or unsuitable| Fallback[Capacity baseline]
```

```mermaid
flowchart LR
  Client --> Vercel[Vercel static SPA]
  Client --> Render[Render Express + Socket.IO single instance]
  Render --> Neon[Neon PostgreSQL]
  Render --> Python[Render private Flask service]
```

Prefer same-site custom subdomains or same-origin proxy for cookies. Render free services may sleep; this is unsuitable for always-on operational queues. Keep the API on one instance until distributed Socket.IO fanout and transaction contention have been evaluated.

The [detailed ER diagram](../database/er-diagram.md) includes keys, timestamps, session storage and audit/model relations. Reporting resolves calendar boundaries in PostgreSQL using the organisation's IANA timezone, including DST. Daily overview metrics follow each event's timestamp; multi-day charts group arrivals and their outcomes by arrival date. Utilisation intersects service intervals with actual open-counter sessions, clipping both to the selected calendar range.

```mermaid
sequenceDiagram
  participant UI as Browser at app domain
  participant Proxy as Same-origin REST proxy
  participant API as Render Express
  participant DB as Neon PostgreSQL
  UI->>Proxy: /api/v1/auth/csrf and login
  Proxy->>API: Forward request and secure session cookie
  API->>DB: Persist CSRF/session before replying
  API-->>Proxy: Host-only HttpOnly Secure SameSite=Lax cookie
  Proxy-->>UI: Cookie belongs to app domain
  UI->>API: WSS public updates connection (explicit socket origin)
  API-->>UI: Public projection and affected service IDs
  UI->>Proxy: Fetch private ticket or role-authorised state
```

Direct cross-origin WSS can receive public projections without an app-domain cookie. Private data comes through authenticated REST. Same-origin Docker verifies the cookie and room path. Actual provider domains and proxy headers remain hosted acceptance checks.
