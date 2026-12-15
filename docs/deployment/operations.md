# Operations and recovery runbook

Scope: one organisation, one API instance. This is a prepared procedure plus a local disposable-database restore drill, not an assertion that hosted backups or monitoring are provisioned. Public rollout remains on hold.

## Backups and retention

Before the pilot, agree recovery objectives with the institution and confirm the provider plan supports them. A proposed starting point is a daily encrypted logical backup, seven daily and four weekly copies, plus a verified pre-migration snapshot. This is a proposal, not an approved retention policy or guaranteed recovery point. Operational ticket/event retention must also be agreed; do not delete history or account records as routine maintenance.

Use PostgreSQL custom-format `pg_dump` with a trusted direct connection. Store credentials in the provider's secret store, encryption keys separately, and backup objects in restricted storage. Never commit dumps, expose them in review bundles or send session data to analytics. Provider snapshots/PITR complement logical exports; verify their configured retention and restore access on the chosen plan.

Restore into a new database with `pg_restore --exit-on-error --single-transaction`, never over the live database. Check migrations, every table's counts and content digests, constraints, readiness, sign-in, ticket recovery and queue actions before routing traffic. Keep the original database intact until the recovery is accepted. Rotate credentials if compromise prompted recovery.

The executed local drill used only the disposable review database: custom-format dump, new temporary restore database, all 11 table counts and canonical row-content digests compared, then temporary dump and restore database removed. [Recorded evidence](../testing/backup-restore.json) contains counts/digests only, no records or credentials. A hosted restore and measured recovery objective still require provisioned infrastructure.

## Monitoring and incident response

Monitor `/api/v1/health` for process liveness and `/api/v1/ready` for database readiness (503 on failure). Record request latency, 5xx and 429 rates, pool saturation, database CPU/storage, WebSocket reconnect frequency, ML deadlines/fallback frequency and queue-action errors. Logs must omit cookies, auth headers, ticket credentials and request bodies. Assign an on-call owner and notification destination before launch; none has been configured or contacted here.

For an incident: preserve redacted diagnostics; check DB readiness and pool pressure; check sessions/proxy/TLS and WebSocket transport; verify ML fallback without activating a synthetic model. Stop new joins with the existing service pause control if needed, preserving existing places and ongoing service. Do not clear queues or delete volumes to resolve an outage.

## Releases and rollback

Record the source revision and immutable image digest, back up before schema changes, apply migrations once, and verify health plus a controlled queue lifecycle. Preserve the previous image and database snapshot. Roll back the application image only when its schema compatibility is established. For incompatible schema changes, restore to a separate database and perform a controlled cutover; do not assume destructive down-migrations exist. Keep sessions and model volumes persistent. The reporting fix and recall counter use existing schema and need no migration.

## Pilot gates

On the actual HTTPS hosts verify cookie rotation, sign-out, CSRF, allowed origins, WSS upgrade/reconnection and backup recovery. Test separate phones, lock/unlock call and recall, audio consent/interruption, 200% text and the waiting-room display. Measure realistic active-ticket/inference traffic on the campus shared network before selecting capacity or changing limits. The [local request-mix measurements](../testing.md) are limited HTTP exercises, not a campus throughput guarantee. Keep synthetic models inactive and the mathematical baseline available.
