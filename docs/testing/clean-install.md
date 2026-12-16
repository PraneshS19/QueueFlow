# Isolated source-only installation verification

Requirements: Node 24.11–24.x, Git, Python 3.11 for research development, and a running Docker engine with Compose `!override` support. Reserve local ports 55435 and 8084. No hosted account is required.

From the repository root:

```sh
node scripts/verify-clean-install.mjs
```

The verifier refuses to overwrite an existing `.verification/clean-install` directory. It copies tracked source and documentation, excludes dependencies, build output and private environments, and creates fresh random local credentials. The default Compose project is `queueflow-clean-install`. For another independent run, supply a fresh `QF_CLEAN_INSTALL_NAME` such as `clean-install-release` and unused `QF_CLEAN_DATABASE_PORT` and `QF_CLEAN_WEB_PORT` values. The name scopes the directory, logs and Compose project.

The exact sequence in that new directory is `npm ci`, `npm run setup`, `npm run typecheck`, `npm test`, `npm run build`, `docker compose up --build -d --wait`, then actual SPA/API/readiness/service HTTP checks. Setup starts its separate PostgreSQL, applies migrations, generates Prisma through installation and provisions development users. Docker builds and starts the frontend, API and Flask runtime. It intentionally does not seed fictional history into the basic development database.

Logs and private environments remain ignored under `.verification`. Share only aggregate exit codes/durations from the final release evidence, never raw credentials or browser traces. A clean installation is a fresh dependency/source/database test; Docker may reuse immutable dependency layers from earlier successful builds.

For full research development in the copied repository, run `npm run setup:ml`, `npm run ml:prepare` and `npm run ml:test`. Synthetic training/registration remains inactive. For the fictional presentation use `npm run demo:setup`, `npm run demo:start` and `npm run demo:reset` as described in [DEMO_GUIDE](../../DEMO_GUIDE.md). These use a separately guarded project on ports 8082/55433, so do not run two demo projects on those ports simultaneously.

Real-browser acceptance uses `E2E_BASE_URL=http://127.0.0.1:8084 npm run test:e2e` in this copy after ML evaluation registration. On Windows set environment variables with PowerShell's `$env:NAME='value'`; select installed Chrome using `E2E_EXECUTABLE_PATH`, or install Playwright Chromium. The normal suite uses the real database/API. The explicitly labelled mock suite remains separate.

Hosted HTTPS/cookie/WSS, physical QR scanning and operating-system audio/device behavior are additional release gates, not consequences of a successful local install.
