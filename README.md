# CricFlow 🏏

**A full-stack cricket tournament management platform** for organizing competitions, managing teams and player profiles, recording ball-by-ball scores, and following matches in real time.

> Portfolio project built with TypeScript, Next.js, Express, PostgreSQL, Prisma, Redis, and Socket.IO.

## Project overview

CricFlow brings tournament operations and live cricket scoring into one application. The codebase is organized as a frontend and backend monorepo.

### Core capabilities

- Tournament, team, and player management
- Match scheduling and match lifecycle management
- Ball-by-ball scoring, innings, and scorecards
- Player profiles and performance statistics
- Tournament and match analytics
- Real-time score updates using Socket.IO and Redis
- JWT-based authentication and role-aware authorization
- Image upload integration with Cloudinary

*Feature availability depends on the current application implementation and configured services.*

## Technology stack

| Area | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| API | Node.js, Express 5, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| Real-time | Socket.IO, Redis, ioredis |
| Authentication | JWT, bcryptjs |
| Validation & security | Zod, Helmet, CORS |
| Testing | Jest, ts-jest, Supertest |

## Architecture

```text
CricFlow/
├── frontend/          # Next.js web application
├── backend/
│   ├── prisma/        # Prisma schema, migrations, seed data
│   └── src/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── services/
│       ├── socket/
│       ├── utils/
│       └── __tests__/
└── .github/workflows/ # CI automation
```

The frontend communicates with the Express API. PostgreSQL stores application data through Prisma, while Redis supports live-score caching and pub/sub. Socket.IO broadcasts match updates to subscribed clients.

## Getting started

### Prerequisites

- Node.js 20 or newer
- npm
- PostgreSQL
- Redis (required for live-score cache and pub/sub features)

### 1. Clone the repository

```bash
git clone https://github.com/atul-kushwaha01/cricketaddda.git
cd cricketaddda
```

### 2. Configure the backend

```bash
cd backend
npm ci
cp .env.example .env
```

Update `.env` with your local PostgreSQL connection, Redis URL, a strong random JWT secret, and Cloudinary credentials if image uploads are enabled.

Set `CLIENT_URL` to the exact frontend origin. Multiple origins can be comma-separated.

### 3. Prepare the database

```bash
npm run db:generate
npm run db:migrate
```

To load the sample tournament data, first ensure `ADMIN_EMAIL` points to an existing user that already has the `ADMIN` role, then run:

```bash
npx prisma db seed
```

Never use public registration to create an administrator account.

### 4. Start the backend

```bash
npm run dev
```

The API defaults to http://localhost:3000. Check its health at http://localhost:3000/health.

### 5. Start the frontend

Open a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

The frontend development server defaults to http://localhost:3001.

## Environment variables

Backend configuration is documented in [backend/.env.example](backend/.env.example).

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `JWT_SECRET` | Secret used to sign and verify JWTs |
| `PORT` | API port (default: 3000) |
| `NODE_ENV` | Runtime environment |
| `CLIENT_URL` | Comma-separated allowed frontend origins |
| `ADMIN_EMAIL` | Existing administrator account used by the sample seed |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |

Do not commit real environment files, API keys, database credentials, or JWT secrets.

## Development commands

### Backend

```bash
npm run dev
npm run build
npm test
npm run test:coverage
npm run db:generate
npm run db:migrate
```

### Frontend

```bash
npm run dev
npm run lint
npm run build
```

## Security notes

- Public self-service registration always creates a `PLAYER` account.
- Administrative privileges must be granted through a trusted, controlled process.
- Configure exact frontend origins in `CLIENT_URL`; production does not use a wildcard fallback.
- Use a cryptographically random `JWT_SECRET` and keep secrets outside version control.
- See [SECURITY.md](SECURITY.md) for vulnerability reporting.

## Testing and continuous integration

Backend unit tests live in `backend/src/__tests__`. The GitHub Actions workflow runs backend tests/build and frontend lint/build on pushes and pull requests.

## Roadmap

- Add end-to-end tests for core tournament and scoring workflows
- Add API documentation and example requests
- Add deployment and observability guides
- Expand automated authorization and real-time event tests

## License

No open-source license is currently declared. All rights are reserved unless a license is added to this repository.
