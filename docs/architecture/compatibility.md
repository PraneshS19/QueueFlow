# Dependency verification — 14 December 2026

Official documentation was consulted before installation. Package resolution and peer dependency checks are captured by npm's lockfile. Exact selected versions are recorded in workspace manifests; intentionally use stable maintained majors rather than upgrading every library together.

| Dependency        | Official reference / compatibility decision                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| React 19          | https://react.dev/versions                                                                                     |
| Vite 8            | https://vite.dev/guide/ — installed Node 24.11 satisfies Node floor                                            |
| Tailwind 4        | https://tailwindcss.com/docs/installation/using-vite — use Vite plugin                                         |
| shadcn            | https://ui.shadcn.com/docs/tailwind-v4 — React 19 + Tailwind 4 supported                                       |
| React Router 7    | https://reactrouter.com/7.18.7/start/declarative/installation — declarative SPA                                |
| TanStack Query 5  | https://tanstack.com/query/latest/docs/framework/react/installation                                            |
| React Hook Form 7 | https://react-hook-form.com/get-started                                                                        |
| Zod 4             | https://zod.dev/                                                                                               |
| Lucide            | https://lucide.dev/guide/react                                                                                 |
| Recharts 3        | https://recharts.github.io/en-US/guide/installation/                                                           |
| Motion 12         | https://motion.dev/docs/react-installation                                                                     |
| Socket.IO 4       | https://socket.io/docs/v4/ — match client and server version                                                   |
| Express 5         | https://expressjs.com/en/starter/installing/                                                                   |
| Prisma 7          | https://www.prisma.io/docs/orm/v7/reference/system-requirements — adapter-pg + PostgreSQL 17                   |
| Express Session   | https://expressjs.com/en/resources/middleware/session/ — PostgreSQL store; secure cookies behind trusted proxy |
| Vitest            | https://vitest.dev/guide/                                                                                      |
| Testing Library   | https://testing-library.com/docs/react-testing-library/intro/                                                  |
| Playwright        | https://playwright.dev/docs/intro                                                                              |
| Flask             | https://flask.palletsprojects.com/en/stable/installation/                                                      |
| pandas            | https://pandas.pydata.org/docs/getting_started/install.html — pin 2.3 for Python 3.11                          |
| NumPy             | https://numpy.org/install/                                                                                     |
| sklearn           | https://scikit-learn.org/stable/install.html — pin 1.7 for Python 3.11                                         |
| joblib            | https://joblib.readthedocs.io/en/stable/installing.html                                                        |
| Gunicorn          | https://docs.gunicorn.org/en/stable/install.html — Unix only                                                   |
| pytest            | https://docs.pytest.org/en/stable/getting-started.html                                                         |

Deployment: https://render.com/docs/websocket and https://render.com/docs/free confirm WebSocket support and free service spin-down. Use one persistent API process for the MVP. Current Vercel Fluid Compute documentation supports native WebSockets; QueueFlow retains the requested Render persistent API architecture for its single-process session/queue model. Neon pooling: https://neon.com/docs/connect/connection-pooling — application pool and direct migration URL must be configured appropriately. Prices and quotas must be rechecked before provisioning; no service has been provisioned.
