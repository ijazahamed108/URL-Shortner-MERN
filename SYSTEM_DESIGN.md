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
- **Mongo operator injection mitigation**: a small Express 5-compatible sanitizer (`middleware/sanitize.js`) that strips `$`-prefixed and dotted keys in place. (The popular `express-mongo-sanitize` reassigns `req.query`, which is a read-only getter in Express 5 and crashes every request — replaced deliberately.)
- **Parameter pollution protection**: `hpp`.
- **Smaller attack surface**: disables `x-powered-by`.

Recommended next steps:

- Add allow/deny list for `originalUrl` hostnames if needed.
- Add request IDs + structured logging for troubleshooting.
- Add captcha / per-IP quotas for public deployments.

## Short code generation: design choices & alternatives

Current approach: `nanoid(7)` — a random, URL-safe (`A-Za-z0-9_-`) 7-character code, with the DB `unique` index as the collision backstop (a duplicate insert returns `409`).

- **Key space:** 64^7 ≈ 4.4 trillion codes. By the birthday bound, collision probability stays negligible until billions of links exist, at which point the unique index + retry still guarantees correctness.
- **Why random over a sequential counter:** no global counter to coordinate across instances (stateless, no single writer), and codes are non-enumerable so users cannot trivially scrape `/0`, `/1`, `/2`...

Alternatives considered:

- **Base62 of an auto-increment counter:** shortest possible codes and zero collisions, but needs a coordinated counter (e.g. a dedicated sequence collection or Redis `INCR`), which adds a write hotspot and enumeration risk.
- **Key Generation Service (KGS):** pre-generate unique keys into a "available" pool and hand them out; eliminates collision checks on the hot path at the cost of an extra service to operate. The natural next step if write volume ever justified it.
- **Hash of the URL (e.g. SHA-256 -> base62, truncated):** gives idempotent dedupe for identical URLs but complicates per-user expiry/custom codes and needs collision handling on truncation.

## Scalability & performance

Read/write profile:

- **Redirect (`GET /:code`) is the hot path** and is read-heavy in any real workload (typical shorteners see ~100:1 reads:writes). It performs a single indexed lookup plus an atomic `$inc`/`$set`.
- **Create (`POST /api/shorten`)** is comparatively rare and does one indexed insert.

Back-of-envelope: at 1,000 redirects/sec, that is ~86M reads/day. Each is an `O(log n)` lookup on the `code` index — trivially served by a single Mongo node; the bottleneck becomes API CPU and connection pool size well before the index.

Scaling approach:

- **Stateless API:** horizontally scale the backend behind a load balancer (no session/local state). Set `TRUST_PROXY=true` so rate limiting sees real client IPs.
- **MongoDB indexing:** `code` unique index for lookups; `expiresAt` TTL index for hands-off cleanup.
- **Caching (next bottleneck):** front the redirect lookup with Redis (`code -> originalUrl`, TTL aligned to `expiresAt`). This turns the hot path into an in-memory read and absorbs traffic spikes / hot links.
- **Decouple analytics:** the per-redirect `$inc` is a synchronous write on the hot path. At high volume, move click tracking to a fire-and-forget queue (e.g. SQS/Kafka) and aggregate asynchronously so redirects stay read-only and fast.
- **Read scaling:** Mongo replica set with secondary reads, or sharding on `code` (hashed) if a single primary's working set is exceeded.

Known bottlenecks (in order they would appear): API instance CPU -> synchronous click-write contention on hot links -> Mongo connection pool -> single-primary write capacity.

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

- `VITE_API_BASE_URL` points to the backend base URL (default `http://localhost:5001`). Inlined at build time.

Reference free-tier topology (Atlas M0 + EC2/Docker/Caddy + S3/CloudFront) with step-by-step instructions: see [DEPLOYMENT.md](DEPLOYMENT.md). The app is containerized (`backend/Dockerfile`) and ships with `docker-compose.yml` (local) and `docker-compose.prod.yml` (production behind Caddy auto-HTTPS).

