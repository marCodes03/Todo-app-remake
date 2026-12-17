# How to Run

## 1. The prototype (works today, no setup needed)

```powershell
cd docs/design/prototype
node server.js
```
Open **http://localhost:4200/**. That's it — no build step, no dependencies. Ctrl+C to stop.

This is a single in-memory JS app: refreshing the page resets all tasks/notes/timer state back to the seed data, except the light/dark theme, which is remembered via `localStorage`. See `docs/features/*/*.md` for exactly what works and what's intentionally a demo/placeholder.

---

## 2. The full stack (Angular + Express + Postgres) — in progress

This is the target architecture from `AGENTS.md`/`implementation.md`. It is being built phase by phase (see `implementation.md`). **Phase 1 works end to end**: you can sign up, log in, change your password and log out, and the app shell, theme switching and placeholder pages run. Kanban, Pomodoro, notes, calendar, analytics, AI and sync are later phases and still exist only in the prototype.

### 2a. One-time setup

**Frontend** (`frontend/`):
```powershell
cd frontend
npm install
```
Tailwind v4 (CSS-first, tokens in `src/styles.css` via `@theme`) and Dexie are already installed; there is no `tailwind.config.js`.

**Backend** (`backend/`):
```powershell
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and replace the placeholder JWT secrets (the file's comments show a one-liner to generate real ones). Never commit `.env`.

**Database** — install Docker Desktop if you haven't, then from the repo root:
```powershell
docker-compose up -d
docker ps        # confirm aether-postgres is healthy
```
Postgres is published on host port **5433** (a local Postgres often owns 5432); override with `POSTGRES_PORT`. Then apply migrations (numbered SQL files in `backend/src/db/migrations/`, tracked in `schema_migrations`):
```powershell
cd backend
npm run db:migrate
```

### 2b. Running it

Three processes, three terminals, from the repo root:

```powershell
# Terminal 1 — database (if not already running from setup)
docker-compose up -d

# Terminal 2 — backend API
cd backend
npm run dev          # API on http://localhost:4400
npm test             # auth API tests (needs the database running)

# Terminal 3 — frontend
cd frontend
npm start            # port 4401 is set in angular.json
```

Open **http://localhost:4401/**.

**Why port 4401, not 4200:** Angular's default dev-server port is 4200, which collides with the prototype server (`docs/design/prototype/server.js`). The frontend is pinned to 4401 in `frontend/angular.json` under the `serve` target's `options.port` (or pass `ng serve --port 4401`) if you want to run the prototype and the new frontend side by side for comparison.

### 2c. Stopping everything
```powershell
docker-compose down       # stops Postgres; add -v to also wipe its data volume
# Ctrl+C in the backend and frontend terminals
```

---

## Troubleshooting
- **`npm install` fails or hangs on a managed/corporate machine or in a sandboxed agent session:** some environments block `registry.npmjs.org` by policy. Run installs from your own normal terminal, outside any sandboxed session, where default network access applies.
- **Port already in use:** something from a previous run is probably still listening. `docker-compose down`, close stray terminals, or check `netstat -ano | findstr :<port>` on Windows to find and stop the process.
- **Postgres container unhealthy:** `docker logs aether-postgres` for the actual error — usually a password/env mismatch between `backend/.env` and `docker-compose.yml`'s defaults.

## Cloud AI (optional)

The Copilot works without any setup: its local helper handles everything offline. To enable the optional cloud AI:

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) and put it in `backend/.env` as `GEMINI_API_KEY=...` (this file is gitignored; never commit it or paste the key into the frontend). Keep **billing off** for that Google project to stay on the free tier; Google then refuses requests past its limits instead of charging.
2. Leave `GEMINI_MODEL=gemini-flash-lite-latest` unless you have a reason to change it. `gemini-flash-latest` was measured at 38 s or more per call, and the older 2.5 models are closed to new keys.
3. Restart the API (`.env` is read at startup). In the app, open the Copilot (the sparkle button or `Ctrl/Cmd+J`), open its settings and switch **Use cloud AI** on. Each user must do this once; it can be turned off any time.

Limits and the kill switch: `AI_USER_DAILY_LIMIT` (50), `AI_GLOBAL_DAILY_LIMIT` (200), `AI_GLOBAL_RPM` (5), and `GEMINI_ENABLED=false` to turn cloud AI off for everyone. The defaults are conservative guesses; compare them with the free-tier limits shown in AI Studio. Quotas reset at midnight UTC.

If a key was ever shared in chat or a document, rotate it in AI Studio.

## Run everything in Docker

One command builds and starts Postgres, the API and the web app:

```bash
docker compose up -d --build
```

| Container | URL |
|---|---|
| `aether-web` (nginx, the Angular build) | http://localhost:4401 |
| `aether-backend` (API; applies migrations on start) | http://localhost:4400 |
| `aether-postgres` | localhost:5433 |

Secrets (`JWT_*`, `GEMINI_API_KEY`) are read from `backend/.env`; the database host and `FRONTEND_ORIGIN` are overridden for the container network. Change host ports with `API_PORT` / `WEB_PORT` in a root `.env`, but the browser build calls `http://localhost:4400`, so changing `API_PORT` also needs a change to `frontend/src/app/config.ts`. Stop the local `npm run dev` / `npm start` servers first, since they use the same ports. `docker compose down` stops everything (add `-v` to wipe the database). The API runs with `NODE_ENV=production`, so the refresh cookie is `Secure`; that works on `localhost` in Chrome and Firefox.
