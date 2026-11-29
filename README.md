# TBN Admin

Internal admin dashboard for The Builder Network: review and verify tradesperson profiles, resolve lead-credit requests, manage users, jobs, reviews and lead fees.

Vite + React 18 + TypeScript + Tailwind + shadcn/ui, @tanstack/react-query, react-router-dom. Same colour tokens and font as TBN-Web.

## Pages

- **Dashboard**: counts that need attention (verifications, credit requests, jobs, revenue).
  A "Jobs by service" card lists the top 10 services by jobs posted (all time, with the last 30 days alongside, an "Other" row for the rest) from `GET /admin/stats/jobs-by-service`; each row links to the Jobs page filtered by that service.
- **Verifications / tradesperson detail**: review queue; each tradesperson's trades are shown grouped by service.
- **Jobs**: every job with its trade and service; filter by status, service, then trade (`?service=&trade=` in the URL).
- **Lead fees**: one fee per trade (taxonomy v2), grouped by service in collapsible sections. Search matches trade and service names and slugs (`?q=`). Edit a trade inline (whole number 0–500, saved optimistically and rolled back on error) or use "Set all in this service" (asks to confirm). Changes apply to jobs posted afterwards; existing jobs keep their fee. Services and trades themselves live in the server's master taxonomy file; admins edit fees only.
- **Audit log**: every admin action, including `trade.lead_fee` (fee from → to) and `service.lead_fee_bulk` (new fee plus every trade's previous fee, expandable). Fee entries link back to Lead fees.

API used for taxonomy v2: `GET /admin/trades`, `PATCH /admin/trades/:slug`, `POST /admin/services/:slug/lead-fee`, `GET /admin/jobs?service=&trade=`. The trade list is fetched once and shared by Lead fees and the Jobs filters.

## Setup

```sh
pnpm install
cp .env.example .env   # optional; defaults to http://localhost:3000
pnpm dev               # http://localhost:5174
```

Needs TBN-Server running, with `http://localhost:5174` allowed by CORS. Sign in with an `ADMIN` account; any other role is rejected.

## Env

| Variable       | Default                 | Notes                              |
| -------------- | ----------------------- | ---------------------------------- |
| `VITE_API_URL` | `http://localhost:3000` | API origin, no trailing slash. Baked in at build time. |

## Scripts

- `pnpm dev`: dev server on port 5174 (strict)
- `pnpm build`: type-check (`tsc -b`) and build static files to `dist/`
- `pnpm lint`: ESLint (same config as TBN-Web)
- `pnpm preview`: serve the built `dist/` on port 5174

## Auth

Tokens live in `localStorage`. `src/lib/api.ts` adds the bearer token, refreshes once on a 401 (concurrent 401s share one refresh), and signs out if the refresh fails.

## Deploy

1. Build with the production API: `VITE_API_URL=https://<production-api> pnpm build`.
2. Host `dist/` as a static site at `https://admin.thebuildernetwork.com`, with an SPA fallback that serves `index.html` for unknown paths.
3. On the server, add `https://admin.thebuildernetwork.com` to `ADMIN_URL` so CORS allows the admin origin.
# TBN-Admin-Web
