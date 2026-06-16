# Local Setup & Test Guide

A complete, beginner-friendly walkthrough to run this URL Shortener on your own computer. If you have never run a MERN app before, just follow the steps in order. Copy-paste the commands exactly.

---

## What is this app?

A URL shortener. You paste a long link, and it gives you a short one (like `http://localhost:5001/abc123`) that redirects to the original. It has:

- A **backend** (Node.js + Express API) that creates and stores short links in a database.
- A **frontend** (React website) where you type the long URL and copy the short one.
- A **database** (MongoDB) that stores the links.

You can run it **two ways**. Pick ONE:

- **Path A - Docker (easiest, recommended).** One command starts the backend + database. You only run the website yourself.
- **Path B - Manual.** You install and start each piece yourself. Good if you cannot use Docker.

---

## 1. Prerequisites (install these first)

| Tool | Why you need it | How to check it's installed |
| --- | --- | --- |
| **Git** | To download (clone) the code | `git --version` |
| **Node.js 20+** | Runs the frontend (and backend in Path B) | `node --version` |
| **npm** (comes with Node) | Installs project packages | `npm --version` |
| **Docker Desktop** (Path A only) | Runs backend + database in containers | `docker --version` |
| **MongoDB** (Path B only) | The database (or use free MongoDB Atlas - see below) | `mongod --version` |

Download links:

- Git: https://git-scm.com/downloads
- Node.js 20 LTS: https://nodejs.org (choose the "LTS" version)
- Docker Desktop: https://www.docker.com/products/docker-desktop/
- MongoDB Community (Path B, optional): https://www.mongodb.com/try/download/community

How to verify everything at once (run in a terminal):

```bash
git --version
node --version    # should print v20.x.x or higher
npm --version
docker --version  # only needed for Path A
```

If any command says "command not found", install that tool before continuing.

---

## 2. Get the code

```bash
git clone https://github.com/<your-username>/URL-Shortner-MERN.git
cd URL-Shortner-MERN
```

> Replace `<your-username>` with the actual GitHub path you cloned from. If you already have the folder, just `cd` into it.

The project has two main folders:

```
URL-Shortner-MERN/
├── backend/    # the API server
└── frontend/   # the React website
```

---

## Path A - Run with Docker (recommended)

This starts the **backend API + MongoDB database** together. You only need to start the website yourself.

### A1. Start Docker Desktop

Open the Docker Desktop app and wait until it says "Docker Desktop is running" (the whale icon stops animating). Nothing else works until Docker is running.

### A2. Start the backend + database

From the project root (`URL-Shortner-MERN/`):

```bash
docker compose up --build
```

Leave this terminal open - it keeps the server running. The first time takes a minute or two (it downloads images).

You'll know it worked when you see logs and no errors. Test it in a **new terminal**:

```bash
curl http://localhost:5001/health
# Expected output:  {"ok":true}
```

Backend is now live at **http://localhost:5001**.

### A3. Start the website (frontend)

Open a **new terminal** (keep the Docker one running):

```bash
cd frontend
cp .env.example .env       # Windows PowerShell: copy .env.example .env
npm install
npm run dev
```

Open the link it prints (usually **http://localhost:5173**) in your browser. Done!

### A4. Stop everything (when finished)

- Stop the website: press `Ctrl + C` in the frontend terminal.
- Stop the backend + database: press `Ctrl + C` in the Docker terminal, then run:

```bash
docker compose down        # stop containers
docker compose down -v     # also erase the database data
```

---

## Path B - Run manually (without Docker)

Use this if you cannot install Docker. You will start the database, backend, and frontend separately (three terminals).

### B1. Get a database (pick ONE)

- **Option 1 - MongoDB Atlas (free, no install).** Easiest. Create a free cluster and copy its connection string by following [DEPLOYMENT.md](DEPLOYMENT.md) "Section 1". It looks like:
  ```
  mongodb+srv://<user>:<password>@<cluster>.mongodb.net/url_shortner
  ```
- **Option 2 - Local MongoDB.** Install MongoDB Community (link above) and start it. Its connection string is:
  ```
  mongodb://127.0.0.1:27017/url_shortner
  ```

### B2. Start the backend (Terminal 1)

```bash
cd backend
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```

Open `backend/.env` in any editor and set `MONGO_URI` to the string from step B1. Then:

```bash
npm install
npm run dev
```

Test it (in another terminal):

```bash
curl http://localhost:5001/health   # Expected: {"ok":true}
```

### B3. Start the frontend (Terminal 2)

```bash
cd frontend
cp .env.example .env        # Windows PowerShell: copy .env.example .env
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

### B4. Stop everything

Press `Ctrl + C` in each terminal.

---

## 3. How to use the app (try it out)

1. Open **http://localhost:5173** in your browser.
2. Paste any long URL, for example `https://www.google.com/search?q=mern+stack`.
3. (Optional) Type a custom code like `my-link`, and/or an expiry in minutes.
4. Click **Shorten URL**.
5. You'll see a short URL with a **copy button** next to it. Click the copy icon.
6. Paste the short URL into a new browser tab and press Enter - it redirects to your original link.

---

## 4. How to run the automated tests

The backend has a test suite that runs without any database setup (it uses a temporary in-memory database).

```bash
cd backend
npm install      # if you haven't already
npm test
```

Expected output ends with something like:

```
Test Files  1 passed (1)
     Tests  13 passed (13)
```

What the tests check: creating short URLs, rejecting bad URLs, duplicate codes, expiry limits, redirects, click counting, and capacity-based eviction.

You can also check the frontend builds and passes linting:

```bash
cd frontend
npm run lint
npm run build
```

---

## 5. Quick manual API test (optional, using curl)

With the backend running on port 5001:

```bash
# 1) Health check
curl http://localhost:5001/health

# 2) Create a short URL
curl -X POST http://localhost:5001/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"originalUrl":"https://example.com","customCode":"demo"}'

# 3) Follow the redirect (look for "302" and a Location header)
curl -i http://localhost:5001/demo

# 4) See its stats (clicks should increase)
curl http://localhost:5001/api/shorten/demo
```

---

## 6. Ports used

| Service | URL | Port |
| --- | --- | --- |
| Frontend (website) | http://localhost:5173 | 5173 |
| Backend (API) | http://localhost:5001 | 5001 |
| MongoDB (database) | - | 27017 |

> We use **5001** (not 5000) because macOS reserves port 5000 for AirPlay. 5001 is free on Windows, macOS, and Linux.

---

## 7. Troubleshooting (common problems)

**"port is already allocated" / "address already in use"**
Something else is using the port. Find and stop it, or change the port.
- See what's on a port (macOS/Linux): `lsof -i :5001`
- Windows: `netstat -ano | findstr :5001`
- To change the backend port: edit `PORT` and `BASE_URL` in `backend/.env`, and `VITE_API_BASE_URL` in `frontend/.env` to match.

**The website loads but shortening fails / "Network Error"**
- Make sure the backend is running: open http://localhost:5001/health - it should show `{"ok":true}`.
- Make sure `frontend/.env` has `VITE_API_BASE_URL=http://localhost:5001`.
- Important: after changing `frontend/.env`, **stop and restart** `npm run dev` (Vite only reads env vars at startup).

**"MongoServerError" / backend won't start (Path B)**
- Your `MONGO_URI` is wrong or MongoDB isn't running.
- For local MongoDB, make sure the database service is started.
- For Atlas, check the username/password and that your IP is allowed in Atlas "Network Access".

**"command not found: npm" or "node"**
- Node.js isn't installed (or the terminal needs restarting after install). Re-check step 1.

**Docker command fails / "Cannot connect to the Docker daemon"**
- Docker Desktop isn't running. Open the app and wait until it's ready, then retry.

**Changes to `frontend/.env` don't take effect**
- Vite bakes env vars in at startup. Stop the dev server (`Ctrl + C`) and run `npm run dev` again.

---

## 8. Success checklist

You're fully set up when all of these are true:

- [ ] `curl http://localhost:5001/health` returns `{"ok":true}`
- [ ] http://localhost:5173 opens the URL Shortener website
- [ ] You can create a short URL and the copy button works
- [ ] Opening the short URL redirects to the original
- [ ] `cd backend && npm test` shows all tests passing

Need to deploy this online for free? See [DEPLOYMENT.md](DEPLOYMENT.md).
