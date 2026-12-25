# Project Structure

```
src/
├── components/        # Shared UI and hooks (steps, add field, undo, timer engine, toast)
│   ├── layout/        # App shell (Layout.tsx)
│   ├── StatCard.tsx   # KPI card used by Insights and Profile
│   └── DonutCard.tsx  # Donut chart card used by Profile
├── pages/             # One folder per route
│   ├── auth/          # sign-in and registration
│   ├── today/         # focus timer, steps, what is next, daily goal
│   ├── insights/      # last 7 days, heatmap, best hour, weekly trend
│   ├── tasks/
│   ├── rewards/
│   ├── profile/
│   └── settings/
├── api/               # fetch client, React Query hooks, mappers, legacy import, push subscription
├── sw.ts, sw/         # service worker (offline shell, push) and its testable logic
├── store/             # Zustand stores for browser-only state (theme, sound, running timer, toast)
├── test/setup.ts      # Vitest setup (jsdom polyfills)
├── index.css          # Colors (light and dark), type, app frame and the pages off MUI
├── theme.ts           # Same colors for the pages still on MUI
├── types.ts           # Shared domain types
├── taskInfo.ts        # Quadrants, what to do next, due dates in words
├── App.tsx            # Theme provider and routes (pages are lazy-loaded)
└── main.tsx           # Entry point
public/                # favicon, manifest, sounds
docs/screenshots/      # Images used by README
server/                # REST API (Fastify + Drizzle + PostgreSQL)
├── src/routes/        # auth, tasks, steps, sessions, points, rewards, stats, import
├── src/domain/        # points ledger, streak, gacha, stats and recurrence rules (no HTTP)
├── src/jobs/          # overdue penalty, push reminders and the scheduler
├── src/services/      # Anthropic client (step suggestions), Web Push sender
├── src/db/            # schema, client, migrate
├── drizzle/           # generated SQL migrations
└── test/              # API tests (in-memory Postgres)
docker-compose.yml     # Postgres for development; `--profile full` adds the API and the web app
Dockerfile, nginx.conf # web image (static build behind nginx, proxies /api)
docs/API.md            # endpoint reference
```

Guidelines:

- Page-specific components stay in the page folder; shared ones go in `components/`.
- Server data goes through the hooks in `src/api/hooks.ts` (React Query); Zustand only holds UI preferences and the running timer.
- Domain types are defined once in `src/types.ts`.
- Tests sit next to the code they cover (`*.test.ts(x)`); web tests fake `fetch` with `src/test/mockApi.tsx`.
- Static images go in `src/assets/`. The images there are not referenced by any page yet.
