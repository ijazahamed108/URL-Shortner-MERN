# URL Shortener (MERN)

A production-ready URL shortener built on the MERN stack. Create short links with optional custom codes and expiry, redirect with click tracking, and deploy the whole thing on a 100% free-tier AWS + MongoDB Atlas setup.

- **Backend:** Express 5 + Mongoose 9 (ES modules)
- **Frontend:** React 19 + Vite + MUI
- **Database:** MongoDB (TTL-based auto-expiry)
- **Ops:** Docker, GitHub Actions CI, Vitest test suite

## Architecture

```mermaid
flowchart LR
  user["User / Recruiter"]
  cf["CloudFront + S3<br/>React SPA"]
  caddy["EC2: Caddy reverse proxy<br/>(auto HTTPS via DuckDNS)"]
  api["Docker: Express API<br/>/api/shorten + /:code"]
  atlas["MongoDB Atlas M0"]

  user -->|"loads UI"| cf
  user -->|"clicks short link"| caddy
  cf -->|"POST /api/shorten"| caddy
  caddy --> api
  api --> atlas
```

The React SPA is only the link-creation UI. The short link itself (`BASE_URL/{code}`) is served by the Express backend, which performs an indexed lookup, increments the click counter, and issues a `302` redirect. Expired links are removed automatically by a MongoDB TTL index.

## Project layout

```
.
├── backend/            # Express API (createApp factory, Zod-validated env)
│   ├── src/
│   ├── tests/          # Vitest + Supertest (in-memory Mongo)
│   └── Dockerfile
├── frontend/           # React + Vite + MUI SPA
├── docker-compose.yml          # local dev (API + Mongo)
├── docker-compose.prod.yml     # EC2 prod (API + Caddy, Atlas DB)
├── Caddyfile                   # auto-HTTPS reverse proxy
├── .github/workflows/          # CI + deploy
├── LOCAL_SETUP.md              # beginner-friendly local setup & test guide
├── DEPLOYMENT.md               # free-tier AWS deploy runbook
└── SYSTEM_DESIGN.md            # design & scaling notes
```

> New here? Follow the step-by-step [LOCAL_SETUP.md](LOCAL_SETUP.md) - it lists every prerequisite and walks you through running and testing the app from scratch.

## Quick start

### Option A - Docker (one command)

Runs the API + MongoDB together:

```bash
docker compose up --build
# API: http://localhost:5001  (health: /health)
```

Then run the frontend:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev          # http://localhost:5173
```

### Option B - run each service directly

```bash
# Backend
cd backend
cp .env.example .env   # set MONGO_URI (local mongo or Atlas)
npm install
npm run dev            # http://localhost:5001

# Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev            # http://localhost:5173
```

Root convenience scripts are also available: `npm run dev:backend`, `npm run dev:frontend`, `npm test`, `npm run build`.

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Liveness check -> `{ ok: true }` |
| `POST` | `/api/shorten` | Create a short URL |
| `GET` | `/api/shorten/:code` | Fetch metadata (clicks, dates) |
| `GET` | `/:code` | `302` redirect to the original URL |

**Create:**
```bash
curl -X POST http://localhost:5001/api/shorten \
  -H 'Content-Type: application/json' \
  -d '{"originalUrl":"https://example.com","customCode":"demo","expiryMinutes":60}'
```
```json
{ "code": "demo", "originalUrl": "https://example.com",
  "shortUrl": "http://localhost:5001/demo", "expiresAt": "..." }
```

Responses: `201` created, `400` invalid payload/URL, `409` code already exists, `404` not found/expired.

## Testing

```bash
cd backend
npm test     # Vitest + Supertest against an in-memory MongoDB (no external DB needed)
```

Covers URL creation, validation, custom-code collisions, expiry clamping, redirects, click tracking, and expired/missing links.

## Configuration

Backend env vars (see `backend/.env.example`): `MONGO_URI` (required), `BASE_URL`, `CORS_ORIGINS`, `TRUST_PROXY`, `PORT`, plus expiry and rate-limit tuning, all validated at startup with Zod.

Frontend (see `frontend/.env.example`): `VITE_API_BASE_URL` — inlined at **build time**.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for a step-by-step, **$0 cost** deploy on MongoDB Atlas M0 + AWS EC2 (Docker + Caddy auto-HTTPS via DuckDNS) + S3/CloudFront, including a teardown checklist.

## Design notes

See [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) for data model, security controls, scaling strategy, and trade-offs.
