# System Design — URL Shortener (MERN)

## Goals

- Provide a simple API to create short links that redirect to an original URL.
- Support optional custom codes and configurable expiration.
- Track basic analytics (click count + last access time).
- Be safe by default (input validation, rate limiting, common HTTP hardening).

Non-goals (for this iteration): auth/user accounts, teams, paid plans, advanced analytics dashboards, custom domains, link previews.

## High-level architecture

### Components

- **Frontend (React + Vite + MUI)**: form to create short URLs and display results.
- **Backend (Express)**:
  - `POST /api/shorten`: create short URL documents
  - `GET /api/shorten/:code`: fetch short URL metadata
  - `GET /:code`: redirect + click tracking
- **MongoDB**:
  - stores `ShortUrl` documents
  - TTL index deletes expired links automatically

### Request flows

#### Create short URL

1. Client sends `POST /api/shorten` with `originalUrl`, optional `customCode`, optional `expiryMinutes`.
2. API validates payload with Zod and validates URL syntax (requires `http`/`https` protocol).
3. API generates `code` if not provided (`nanoid`) and clamps expiry range.
4. API inserts a `ShortUrl` document.
5. API returns `{ shortUrl, code, expiresAt, originalUrl }`.

#### Redirect

1. Browser requests `GET /:code`.
2. API queries for a non-expired doc and updates:
   - increments `clicks`
   - sets `lastAccessedAt`
3. If found, returns `302` redirect to `originalUrl`. If not found/expired, returns `404`.

## Data model

### `ShortUrl` (MongoDB)

- `code` (string, unique, indexed)
- `originalUrl` (string)
- `createdAt` (date)
- `expiresAt` (date, indexed + TTL)
- `clicks` (number)
- `lastAccessedAt` (date | null)

TTL index is defined on `expiresAt` with `expireAfterSeconds: 0`, so MongoDB will delete documents soon after expiration time.

## API design

### `POST /api/shorten`

- **Request body**
  - `originalUrl` (required, string)
  - `customCode` (optional, 4–32 chars, `[a-zA-Z0-9_-]`)
  - `expiryMinutes` (optional, integer)
- **Responses**
  - `201`: created
  - `400`: invalid payload / invalid URL
  - `409`: short code already exists

### `GET /api/shorten/:code`

- **Responses**
  - `200`: metadata
  - `404`: not found / expired

### `GET /:code`

- **Responses**
  - `302`: redirect
  - `404`: not found / expired

## Security & abuse controls

Implemented:

- **Input validation**: Zod schema + URL validation requiring protocol.
- **CORS**: restrict origins via `CORS_ORIGINS` env.
- **Rate limiting**: `express-rate-limit` (configurable).
- **HTTP headers**: `helmet()`.
- **Mongo operator injection mitigation**: `express-mongo-sanitize`.
- **Parameter pollution protection**: `hpp`.
- **Smaller attack surface**: disables `x-powered-by`.

Recommended next steps:

- Add allow/deny list for `originalUrl` hostnames if needed.
- Add request IDs + structured logging for troubleshooting.
- Add captcha / per-IP quotas for public deployments.

## Scalability & performance

Read patterns:

- Redirect path is the hottest endpoint; it performs one indexed lookup + atomic update.

Scaling approach:

- **Stateless API**: horizontally scale backend behind a load balancer.
- **MongoDB indexing**: `code` unique index for lookup; `expiresAt` TTL index for cleanup.
- **Caching** (future): cache `code -> originalUrl` in Redis for very high redirect volumes, with TTL aligned to `expiresAt`.

## Observability

Current:

- `morgan('tiny')` in non-test environments.

Recommended:

- Add health checks (`GET /health` already exists).
- Add metrics (requests, latency, error rates) and dashboards.
- Add alerting on 5xx rate and latency p95/p99.

## Deployment notes

Environment variables (backend):

- `MONGO_URI` (required)
- `BASE_URL` (used to construct returned `shortUrl`)
- `CORS_ORIGINS` (comma-separated)
- `PORT`, `NODE_ENV`, plus rate-limit and expiry configs

Frontend:

- `VITE_API_BASE_URL` points to the backend base URL (default `http://localhost:5000`).

