# Installation and configuration

Install Node.js from 24.11 through 24.x, Git and Docker Engine or Docker Desktop with Compose support for `!override`. Install Python 3.11 for local ML work. Docker builds its own Python environment.

## Development

```sh
npm ci
npm run setup
npm run dev
```

Open `http://localhost:5173`. `npm ci` generates Prisma. Setup starts PostgreSQL, applies the checked-in migrations, seeds development services and accounts and writes private local credentials to ignored `LOCAL_ACCESS.md`. Sign in and open a counter before trying to join its service. A seed rerun preserves existing passwords. Use `npm run setup:ml` and `npm run dev:ml` to run Flask locally. The mathematical estimate works when Flask is unavailable.

To run the application in containers after setup, use `docker compose up --build -d --wait` and open `http://localhost:8080`. The full stack contains Nginx, the API, PostgreSQL and Flask. Review the [Docker recovery procedures](deployment/operations.md) before changing persistent volumes.

## Isolated demonstration and tests

Use `npm run demo:setup` and `npm run demo:start` to create the fictional demonstration on port 8082. Its generated access file is `.demo/ACCESS.md`. The [demo guide](../DEMO_GUIDE.md) explains the seeded service journey and reset. For tests, use a separate database with migrations applied, disposable seed credentials and the documented browser settings. See [testing](testing.md) and [source-only verification](testing/clean-install.md).

## Environment configuration

`npm run setup` creates a development `.env` if none exists. Set values before setup if you use different ports. Use provider secret stores for production. [Development template](../.env.example) · [Production template](../.env.production.example).

| Variables                                                                                                           | Purpose                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`, `DIRECT_URL`                                                                                        | PostgreSQL runtime connection and direct connection for Prisma migrations. For hosted environments use the provider’s pooled runtime and direct migration URLs. |
| `NODE_ENV`, `PORT`                                                                                                  | Process environment and Express port. Compose exposes the web proxy and keeps API and ML on its internal network.                                               |
| `WEB_ORIGIN`, `COMPOSE_WEB_ORIGIN`                                                                                  | Allowed API browser origin and its Compose equivalent. Use the real HTTPS origin in production.                                                                 |
| `SESSION_SECRET`, `COOKIE_SECURE`, `TRUST_PROXY`                                                                    | Random session secret, Secure cookies and trusted proxy configuration. Match proxy settings to the actual hosted hop count.                                     |
| `ML_URL`, `ML_INTERNAL_KEY`                                                                                         | Internal Flask URL and a shared random inference key used by both processes.                                                                                    |
| `VITE_DATA_MODE`, `VITE_SOCKET_URL`                                                                                 | Build-time API or labelled preview mode, and optional Socket.IO origin. Leave the socket URL blank for a same-origin proxy.                                     |
| `POSTGRES_PASSWORD`                                                                                                 | Local Compose database password. If changed, use the same password in local PostgreSQL URLs.                                                                    |
| `SEED_ADMIN_PASSWORD`, `SEED_STAFF_PASSWORD`                                                                        | Generated local development or demo credentials. Setup and the demo helper maintain separate environments.                                                      |
| `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_PASSWORD`, `ORGANISATION_NAME`, `ORGANISATION_TIMEZONE` | Trusted production bootstrap inputs. Remove the temporary admin password from the provider after provisioning.                                                  |

Production provisioning, HTTPS, proxy, WSS and backup verification are covered in the [deployment guide](deployment/guide.md).
