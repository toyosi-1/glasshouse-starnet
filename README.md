# Glasshouse — Works Management

Multi-site facilities operations platform for facility managers, supervisors, technicians, procurement and finance teams.

## Stack

- React 19 + TypeScript + Vite
- React Router 7, Zustand 5, Tailwind CSS
- Supabase (Postgres + Auth + Realtime + Storage)
- PWA (vite-plugin-pwa, injectManifest)

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

Enable the demo login tabs locally with `VITE_ENABLE_DEMO_MODE=true npm run dev`.

## Useful commands

```bash
npm run lint          # ESLint
npm run build         # typecheck + production build
```

See `AGENTS.md` for environment variables, migrations, deployment, and the smoke-test harness.
