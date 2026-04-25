# URL Shortener (MERN)

Monorepo:

- `backend/`: Express + MongoDB (Mongoose)
- `frontend/`: React + Vite + MUI

## Features

- Create short URLs with optional `customCode`
- Optional expiry (minutes); expired links stop resolving
- Redirect endpoint: `GET /:code`
- Basic protections: Helmet, rate limiting, mongo sanitize, HPP, compression

## Quick start (local)

### 1) Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Backend runs on `http://localhost:5000`.

### 2) Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`.

## API

- `POST /api/shorten`
  - body: `{ "originalUrl": "https://...", "customCode"?: "abc", "expiryMinutes"?: 60 }`
  - returns: `{ code, originalUrl, shortUrl, expiresAt }`
- `GET /api/shorten/:code` returns metadata (clicks, createdAt, expiresAt, lastAccessedAt)
- `GET /:code` redirects (302) to the original URL (and increments clicks)

## Docs

See `SYSTEM_DESIGN.md`.

