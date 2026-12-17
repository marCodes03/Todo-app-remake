# Aether Productivity Suite

A productivity app combining Kanban task management, a Pomodoro focus timer, a Markdown notepad, a calendar, analytics, and an AI copilot, built around a **Bento Box Grid** layout and a **Soft UI** visual language (diffuse layered shadows with hairline borders; no neumorphism). See [`brand.md`](./brand.md) and [`docs/design/design-system.md`](./docs/design/design-system.md) for the full design spec.

## Status

| Piece | State |
|---|---|
| `docs/design/prototype/` | **Complete demo.** A static HTML/CSS/JS version of every feature with in-memory state (resets on reload, except theme). The best place to see the intended UX. |
| `frontend/` | **Phases 1 to 5 built.** Angular 22 + Tailwind v4: theme engine, app shell, login/signup, change-password, Kanban board, Pomodoro timer, Markdown notepad, Month/Week/Day calendar with a custom date picker, an analytics dashboard (KPIs, weekly focus chart, streak, priority split), and an AI Copilot (works offline with a local helper; optional Gemini cloud AI). Phases 2 to 5 await a manual browser check. |
| `backend/` | **Phases 1 to 5 built** (Phase 4 needed no backend work). Express 5 + TypeScript + PostgreSQL: auth (httpOnly refresh cookie), tasks with subtasks, pomodoro logs, notes, an AI gateway (opt-in Gemini with quotas and fallback), health check. Covered by automated tests. |
| `docker-compose.yml` | **Working.** Runs PostgreSQL 16 (`aether-postgres`) on host port 5433. |

The long-term plan is in [`implementation.md`](./implementation.md) (six phases) and [`AGENTS.md`](./AGENTS.md). Phase 6 (cloud sync and hardening) is not started.

Exact run commands are in [`HOW_TO_RUN.md`](./HOW_TO_RUN.md).

## Quick start

```powershell
docker-compose up -d                 # database
cd backend; npm install; npm run db:migrate; npm run dev     # API  http://localhost:4400
cd frontend; npm install; npm start                          # app  http://localhost:4401
cd docs/design/prototype; node server.js                     # demo http://localhost:4200
```

Copy `backend/.env.example` to `backend/.env` first and replace the JWT secrets (the file shows a one-liner to generate them).

## Repository layout
```
frontend/      Angular client (standalone components, signals, Tailwind v4)
backend/       Express + PostgreSQL API, numbered SQL migrations, vitest tests
docker-compose.yml   Local PostgreSQL
docs/
  design/      design-system.md and the static prototype (prototype/)
  features/    One requirements doc per feature, describing prototype behavior
               plus a "Deferred to a future build" section
skills/        Brand and design notes for AI agents
brand.md       Brand identity, color palette, Soft UI principles
implementation.md   Phased build plan
AGENTS.md      Original architecture blueprint
CLAUDE.md      Operating guide for Claude Code: current state, decisions, conventions
HOW_TO_RUN.md  Run and troubleshooting guide
```

## Design system in one paragraph
Light mode: Vapor Grey `#E0F2F1` canvas, Celeste `#B2EBF2` and Flowing Mint `#B2DFDB` accents. Dark mode: Midnight Nebula `#191970` canvas, Abyssal `#008080` and Lunar Gold `#DAA520` accents. Cards use diffuse multi-layer drop shadows (Soft UI) instead of dual-tone extrusion. Geist for display and body type, Geist Mono for numbers, Inter as a sans fallback.

## Ports
Prototype 4200 · Angular 4401 · API 4400 · PostgreSQL 5433.

## Contributing / working in this repo
If you're an AI coding agent, read [`CLAUDE.md`](./CLAUDE.md) first. It says what exists today, which decisions are already made, and which document to trust for what.
