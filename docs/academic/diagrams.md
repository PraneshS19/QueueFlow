# Implemented system diagrams

The diagrams describe implemented local behaviour and the prepared hosted target. The hosted target is not a claim of deployment.

## Use cases

[Standalone SVG](figures/use-cases.svg) · [PNG](figures/use-cases.png)

```mermaid
flowchart LR
 Guest[Customer] --> Select[Select service / scan QR]
 Guest --> Join[Join and recover private ticket]
 Guest --> Cancel[Cancel waiting ticket]
 Staff[Staff] --> Auth[Sign in]
 Staff --> Desk[Open / close owned counter]
 Staff --> Lifecycle[Call / recall / start / complete / no-show]
 Admin[Administrator] --> Manage[Manage services / counters / users]
 Admin --> Report[Recorded analytics / CSV / ML evaluation]
 Viewer[Waiting-room viewer] --> Display[Public tokens and counters]
```

## Domain class diagram

[Standalone SVG](figures/domain-class-diagram.svg) · [PNG](figures/domain-class-diagram.png)

```mermaid
classDiagram
 Organisation "1" --> "*" Service
 Organisation "1" --> "*" User
 Service "1" --> "*" Counter
 Service "1" --> "*" Queue
 Queue "1" --> "*" Token
 Counter "0..1" --> "*" Token
 Token "1" --> "*" TokenEvent
 Token "1" --> "*" Prediction
 ModelVersion "0..1" --> "*" Prediction
 User "1" --> "*" CounterSession
 Counter "1" --> "*" CounterSession
 class Token {
  string id
  int sequence
  TokenStatus status
  Date joinedAt
  Date calledAt
 }
 class Counter {
  string id
  bool open
  string ownerId
 }
 class Session {
  string sid
  json sess
  Date expire
 }
```

These are persisted domain types, not invented service classes or public account APIs. Session has no relational FK. Counter.ownerId and TokenEvent.actorId are application-validated identity references.

## ER diagram

[Standalone SVG](figures/er-diagram.svg) · [PNG](figures/er-diagram.png)

The complete keys, optionality and field-level diagram is maintained in [the authoritative ER document](../database/er-diagram.md), derived from [the actual Prisma schema](../../apps/api/prisma/schema.prisma).

```mermaid
erDiagram
 Organisation ||--o{ Service : offers
 Organisation ||--o{ User : employs
 Service ||--o{ Counter : contains
 Service ||--o{ Queue : partitions
 Queue ||--o{ Token : issues
 Counter o|--o{ Token : serves
 Token ||--o{ TokenEvent : audits
 Token ||--o{ Prediction : captures
 ModelVersion o|--o{ Prediction : explains
 Counter ||--o{ CounterSession : records
 User ||--o{ CounterSession : operates
```

## Activity diagram

[Standalone SVG](figures/activity-diagram.svg) · [PNG](figures/activity-diagram.png)

```mermaid
flowchart TD
 Start[Choose service] --> Available{Service open and not paused?}
 Available -->|no| Explain[Show unavailable state]
 Available -->|yes| Lock[Begin locked join transaction]
 Lock --> Existing{Matching active / idempotent ticket?}
 Existing -->|yes| Recover[Recover existing ticket]
 Existing -->|no| Issue[Allocate sequence and save token/event]
 Issue --> Commit[Commit]
 Commit --> Notify[Publish invalidation]
 Notify --> Wait[Display waiting ticket]
 Recover --> Wait
 Wait --> Call[Staff calls FIFO head]
 Call --> Arrive{Visitor arrives?}
 Arrive -->|yes| Serve[Start then complete]
 Arrive -->|no| Recall[Recall or mark no-show]
```

## Sequence diagram

[Standalone SVG](figures/sequence-diagram.svg) · [PNG](figures/sequence-diagram.png)

```mermaid
sequenceDiagram
 participant C as Customer
 participant API as Express
 participant DB as PostgreSQL
 participant S as Staff
 C->>API: CSRF session and join request
 API->>DB: Locked transaction / idempotency / token event
 DB-->>API: Commit
 API-->>C: Private ticket via session
 S->>API: Call-next with authorised desk
 API->>DB: Lock and claim FIFO head
 DB-->>API: Commit
 API-->>C: Socket.IO invalidation metadata
 C->>API: Fetch authoritative private ticket
 API-->>C: Counter / called state / recall count
```

## Data flow level 0

[Standalone SVG](figures/data-flow-level-0.svg) · [PNG](figures/data-flow-level-0.png)

```mermaid
flowchart LR
 C[Customer] -->|service / join / cancellation| Q[QueueFlow]
 S[Staff] -->|authenticated desk actions| Q
 A[Administrator] -->|management / reporting requests| Q
 Q -->|private ticket state| C
 Q -->|queue state / history| S
 Q -->|recorded analytics / CSV / evaluation| A
 Q -->|public token / counter| D[Public display]
```

## Data flow level 1

[Standalone SVG](figures/data-flow-level-1.svg) · [PNG](figures/data-flow-level-1.png)

```mermaid
flowchart LR
 Client[Browser] --> Auth[Session / CSRF / role validation]
 Auth --> Queue[Transactional queue engine]
 Auth --> Management[Service / counter / staff management]
 Auth --> Reporting[Recorded analytics]
 Queue <--> DB[(PostgreSQL)]
 Management <--> DB
 Reporting <--> DB
 Queue --> Events[Public invalidation metadata]
 Events --> Client
 Queue <--> Inference[Bounded internal prediction]
 Inference <--> Flask[Flask pipeline or baseline]
 Inference --> DB
```

## Deployment diagram

[Standalone SVG](figures/deployment-diagram.svg) · [PNG](figures/deployment-diagram.png)

```mermaid
flowchart LR
 Browser[Browser HTTPS] --> Vercel[Vercel SPA + REST rewrite]
 Vercel --> API[Render API / Socket.IO single instance]
 Browser -->|explicit WSS origin| API
 API --> Neon[(Neon pooled PostgreSQL)]
 API --> ML[Render private Flask]
 ML --> Disk[Trusted model disk]
 Direct[Migration job / direct URL] --> Neon
```

This is the prepared target. The verified local option is Docker Nginx + API + private Flask + PostgreSQL with separate persistent volumes.

## ML pipeline diagram

[Standalone SVG](figures/ml-pipeline-diagram.svg) · [PNG](figures/ml-pipeline-diagram.png)

```mermaid
flowchart LR
 Synthetic[Seeded causal simulation] --> Validate[Validate provenance / targets / features]
 Export[Trusted deidentified observed export] --> Validate
 Validate --> Split[Purged chronological train / validation / test]
 Split --> Models[Baseline / linear / forest / boosting]
 Models --> Select[Select on validation MAE]
 Select --> Test[Held-out metrics / charts / model card]
 Test --> Artifact[Trusted versioned pipeline]
 Artifact --> Shadow[Offline observed evaluation]
 Shadow --> Review[Independent review before activation]
 Artifact --> Flask[Internal inference]
 Flask --> Gate[Active observed registry gate]
 Gate --> Customer[Customer estimate]
 Fallback[Mathematical baseline] --> Customer
```

Synthetic results never automatically pass the operational activation gate.
