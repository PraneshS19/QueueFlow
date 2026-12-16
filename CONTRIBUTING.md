# Contributing to QueueFlow

Start with the [installation guide](docs/installation.md) and use a disposable local database for tests. The project is feature-frozen for v1.0.0. Keep changes focused on correctness, security, reproducibility and documentation.

- Follow the existing web, API, contracts and ML module structure. If you change a route or event, update its shared contract and documentation.
- Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Use the [testing guide](docs/testing.md) for browser and Python verification with disposable credentials.
- Use synthetic or explicitly fictional data for reproduction. Keep environment files, raw logs, tokens, recordings with credentials and model binaries outside commits.
- Describe the observable change and the tests you ran. Report security concerns through the [security policy](SECURITY.md).
