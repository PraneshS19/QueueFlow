# QueueFlow demonstration

Prerequisites: Node 24.11+, Docker with Compose supporting `!override`, and `npm ci` in the repository root. No operational database is used.

```sh
npm run demo:setup
npm run demo:start
```

Open http://127.0.0.1:8082. Generated account details are in the ignored `.demo/ACCESS.md`; never publish this file. Setup creates an isolated `queueflow-demo` Compose project, PostgreSQL database `queueflow_demo` on loopback port 55433, five fictional services and 35 days of historical activity. The organisation name explicitly identifies fictional data. ML evaluation registration remains synthetic and inactive.

`npm run demo:reset` rebuilds if needed and replaces only the guarded dedicated local demo records. It invalidates demo sessions. It cannot target production, another database name, another host or another port. `demo:start` preserves the current data; use setup at least once first. Other Compose projects and volumes remain intact.

For a repeatable presentation, reset before starting. Use separate browser profiles or private windows for customer, staff and administrator.

1. In the administrator QR page show the Fee payments entry code. On this loopback-only deployment open its URL in the customer window; a physical phone needs an authorised reachable hostname and is a separate acceptance gate.
2. Customer selects Fee payments and joins. Its seed has one customer being served and no preloaded waiting customers, so the newly joined ticket is the next waiting visitor. Show its private token, position and occupied-counter estimate.
3. Sign in as the supplied staff account. Open the closed Fee payments walkthrough desk and select it.
4. Call next. Observe the customer's live called state and desk assignment. Enable sound explicitly before demonstrating call or recall audio; browser permission and device volume affect audibility.
5. Recall the token, start service and complete it. Show the customer lifecycle and retained history. Refresh to demonstrate session recovery.
6. In administrator analytics select the relevant period and inspect the resulting recorded completion. Historical records are fictional database rows, not hardcoded dashboard values.
7. Open ML insights. Explain the synthetic model comparison, version and inactive state. The mathematical baseline remains operational. Use the [final ML report](docs/machine-learning/final-report.md) and notebook for the ten research figures; synthetic evaluation does not establish customer accuracy.
8. Show the public display: token numbers and desk names, without customer identities or private ticket credentials.

Historical records include completed, cancelled and missed tickets, ordered arrival/call times and nonoverlapping desk sessions. Other services include waiting, called and serving examples. The primary staff account is reserved for the walkthrough desk; fictional colleagues own the pre-opened desks.

Stop this environment without deleting data using `docker compose -p queueflow-demo --env-file .demo/.env -f compose.yaml -f compose.demo.yaml stop`. Never delete operational volumes as part of a demo reset.
