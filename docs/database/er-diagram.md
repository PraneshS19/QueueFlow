# QueueFlow entity relationships

```mermaid
erDiagram
  Organisation ||--o{ User : employs
  Organisation ||--o{ Service : offers
  Service ||--o{ Counter : contains
  Service ||--o{ Queue : partitions
  Queue ||--o{ Token : issues
  Counter o|--o{ Token : serves
  User ||--o{ CounterSession : operates
  Counter ||--o{ CounterSession : records
  Token ||--o{ TokenEvent : audits
  Token ||--o{ Prediction : captures
  ModelVersion o|--o{ Prediction : explains
  Organisation {
    string id PK
    string name
    string timezone
  }
  User {
    string id PK
    string organisationId FK
    string email UK
    string passwordHash
    Role role
    boolean active
  }
  Service {
    string id PK
    string organisationId FK
    string prefix "unique within organisation"
    float averageMinutes
    boolean paused
    boolean archived
  }
  Counter {
    string id PK
    string serviceId FK
    string name "unique per service"
    boolean open
    string ownerId "validated staff identity"
  }
  Queue {
    string id PK
    string serviceId FK
    string day "unique service and local day"
    int sequence "persistent issuance high-water mark"
  }
  Token {
    string id PK
    string queueId FK
    string counterId FK
    int sequence "unique within queue"
    string number "public display identifier"
    string accessHash UK
    string guestId
    string idempotencyKey UK
    TokenStatus status
    timestamptz joinedAt
    timestamptz calledAt
    timestamptz startedAt
    timestamptz completedAt
    timestamptz cancelledAt
    timestamptz noShowAt
  }
  TokenEvent {
    string id PK
    string tokenId FK
    string kind
    string actorId "audit identity"
    timestamptz createdAt
  }
  CounterSession {
    string id PK
    string counterId FK
    string userId FK
    timestamptz openedAt
    timestamptz closedAt
  }
  Prediction {
    string id PK
    string tokenId FK
    string modelVersionId FK
    string source
    float minutes
    json features "captured before outcome"
    timestamptz createdAt
  }
  ModelVersion {
    string id PK
    string version UK
    string source
    json metrics
    boolean active
  }
  Session {
    varchar sid PK
    json sess "server-only user and guest credentials"
    timestamp expire
  }
```

`Counter.ownerId` and `TokenEvent.actorId` are validated identity references rather than declared Prisma relations. Sessions are maintained by connect-pg-simple and intentionally have no relational foreign key: authentication revalidates the stored user on every protected request. Guest ticket credentials remain server-side. PostgreSQL partial unique indexes independently enforce one active ticket per guest and one called/serving ticket per counter. Counter and service records with history are retained.
