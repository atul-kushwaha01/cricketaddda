# CricFlow — Cricket Tournament Management Platform

CricFlow is a full-stack cricket tournament management platform for organizing competitions, managing teams and players, scheduling matches, and following live scores.

> Portfolio project. Review the setup and security notes before deploying a public instance.

## Highlights
- Tournament and team management
- Player profiles and statistics
- Match scheduling and fixtures
- Ball-by-ball scoring with innings and match summaries
- Live score updates using Socket.IO
- Redis-backed live-score caching and pub/sub
- Role-based authorization for administrative operations
- Request validation with Zod

## Technology
| Layer | Stack |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Backend | Node.js, Express 5, TypeScript |
| Database | PostgreSQL, Prisma 6 |
| Authentication | JWT, bcryptjs, NextAuth credentials |
| Realtime | Socket.IO, Redis |
| Validation & tests | Zod, Jest, Supertest |

## Architecture
- `frontend/` — Next.js application, routes, UI components, API client, and client-side validation.
- `backend/` — Express API, route/controller/service layers, Prisma schema and migrations, authentication middleware, Socket.IO handlers, and tests.

```text
Next.js UI → Express route → middleware/controller → service → Prisma → PostgreSQL
                                      └── Socket.IO / Redis → live clients
```

## Getting started

### Prerequisites
- Node.js 20 or later
- npm
- PostgreSQL
- Redis (used for live-score cache/pub/sub; optional Redis operations have fallback behavior)

### 1. Clone
```bash
git clone https://github.com/atul-kushwaha01/cricketaddda.git
cd cricketaddda
```

### 2. Backend
```bash
cd backend
npm ci
```
Create `backend/.env`:
```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/cricflow"
JWT_SECRET="replace-with-a-long-random-secret"
CLIENT_URL="http://localhost:3001"
PORT=3000
NODE_ENV="development"
```
Then:
```bash
npx prisma generate
npx prisma migrate deploy
npm run dev
```
Health endpoint: `http://localhost:3000/health`.

### 3. Frontend
In another terminal:
```bash
cd frontend
npm ci
```
Create `frontend/.env.local` with the API URL consumed by the frontend:
```dotenv
NEXT_PUBLIC_API_URL="http://localhost:3000"
```
Start with `npm run dev` and open `http://localhost:3001`.

> Confirm exact environment variable names against the deployment configuration. Never commit real secrets.

## Useful commands
Backend: `npm run dev`, `npm test`, `npm run test:coverage`, `npm run build`, `npx prisma generate`, `npx prisma migrate deploy`.

Frontend: `npm run dev`, `npm run lint`, `npm run build`.

## Security
- Public registration always creates a `PLAYER`; the client cannot grant itself `ADMIN`.
- Provision administrators only through a trusted, out-of-band process. Do not add public admin self-registration.
- Set `CLIENT_URL` to a comma-separated allowlist of exact trusted frontend origins in production. The default is local development only.
- Use a unique, high-entropy `JWT_SECRET`; keep database credentials and provider keys out of Git.
- Use HTTPS in production and restrict database/Redis network access.

See [SECURITY.md](SECURITY.md) for vulnerability reporting.

## Testing and CI
Backend tests live in `backend/src/__tests__`. GitHub Actions runs backend tests/build and frontend lint/build on pushes and pull requests.

## Project status
This repository is under active development. CI results are the source of truth for build/test status; static source review is not a substitute for running the application in a configured environment.

## License
No license has been added. All rights are reserved unless a license is explicitly added to this repository.
