# Pump Up

A mobile-first PWA on Cloudflare. One Worker serves a React app and a small JSON API backed by D1 and an LLM.

**Stack:** Cloudflare Workers + [Hono](https://hono.dev) · Vite + React + TypeScript (served as static assets) · D1 (SQLite) · Workers AI, or Claude when `LLM_API_KEY` is set · Recharts · IndexedDB (`idb`) · a hand-written service worker.

## What's in the box

| Page | What it does |
| --- | --- |
| **Data** | Pick a CSV. It's parsed in the browser (Papa Parse), a D1 table is created from the header (every column `TEXT`), and rows are uploaded in batches of 500. Browse tables with search across all columns, pagination, and a "rows per value" chart. |
| **Ask** | Type a question. The Worker sends the table name, column names and 5 sample rows to the LLM and asks for one read-only `SELECT`. It checks the query is SELECT-only, runs it on D1 (capped at 200 rows) and returns the rows plus a short plain-English answer. |
| **Form** | Offline-first form. Entries are saved to IndexedDB first and shown with a **pending** badge, then POSTed to D1 when the device is online (on load, on the `online` event, and every 30 s). Sync is idempotent because ids are generated on the device. |
| **Charts** | One reusable `<Chart url="…" />` component fed by any GET route that returns `{ data: [{ label, value }] }`. |
| **PWA** | `manifest.webmanifest`, icons and `public/sw.js`, which precaches the app shell so the app opens with no network. |

## Project layout

```
worker/                  Cloudflare Worker (Hono), everything under /api/*
  index.ts               routes + error handling
  routes/datasets.ts     CSV tables: create, insert batches, list, search/paginate, delete
  routes/ask.ts          "Ask the data": prompt -> SQL -> validate -> run -> answer
  routes/entries.ts      offline form sync target
  routes/charts.ts       chart data routes ({ data: [{ label, value }] })
  llm.ts                 Workers AI or Claude (LLM_API_KEY)
  sql.ts                 identifier sanitizing + SELECT-only validator
src/                     React app
  components/Chart.tsx   the reusable chart
  lib/outbox.ts          IndexedDB outbox, sync, pending/online hooks
  pages/                 Data, Table, Ask, Form, Charts
public/                  manifest, service worker, icons
migrations/              D1 migrations
samples/people.csv       a small CSV to try the upload with
wrangler.jsonc           Worker, assets, D1 and AI bindings
```

## Run locally

Requires Node 20+.

```bash
npm install
npm run migrate     # create the tables in the local D1 database (.wrangler/state)
npm run dev         # http://localhost:5173: React app and Worker together, with hot reload
```

`npm run dev` runs the Worker in workerd with a local D1, so no Cloudflare account is needed for the Data and Form pages and the charts.

**The "Ask" page needs an LLM.** Either:

- **Workers AI** (default): run `npx wrangler login` once. In local dev the AI binding calls Cloudflare's servers and uses your account's Workers AI allowance.
- **Claude**: `cp .dev.vars.example .dev.vars` and set `LLM_API_KEY` to an Anthropic API key from the [Claude Console](https://platform.claude.com/). When it's set, Claude is used instead of Workers AI. The default model is `claude-opus-5-5`; set `LLM_MODEL` to change it.

`GET /api/health` shows which LLM is active.

The service worker is only registered in production builds. To test the PWA and offline mode locally, run `npm run preview` (builds, then serves the production Worker on http://localhost:4173).

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server (Vite + Worker + local D1) |
| `npm run migrate` | Apply migrations to the local D1 |
| `npm run migrate:remote` | Apply migrations to the deployed D1 |
| `npm run build` | Build the client and the Worker into `dist/` |
| `npm run preview` | Build, then serve the production build locally |
| `npm run deploy` | Build, apply remote migrations, deploy |
| `npm run typecheck` | TypeScript check |

## Deploy to Cloudflare

One-time setup:

```bash
npx wrangler login
npx wrangler d1 create hackathon-starter-db
```

Copy the `database_id` it prints into `wrangler.jsonc` (replacing the `00000000-…` placeholder) and commit it. Then:

```bash
npm run deploy
```

This builds, applies migrations to the remote D1 and deploys. The app goes live at `https://hackathon-starter.<your-subdomain>.workers.dev`. To use Claude in production instead of Workers AI:

```bash
npx wrangler secret put LLM_API_KEY
```

Later deploys are just `npm run deploy`. To change the database schema, add a new file in `migrations/` (for example `0002_add_tags.sql`, or run `npx wrangler d1 migrations create DB add_tags`), then run `npm run migrate` locally. `npm run deploy` applies it remotely.

## Add a teammate

1. **GitHub access.** Repo → Settings → Collaborators → *Add people*. Or from the CLI:
   `gh api -X PUT repos/<owner>/hackathon-starter/collaborators/<their-username> -f permission=push`
2. **Cloudflare access** (only if they need to deploy or use Workers AI locally). Cloudflare dashboard → *Manage account* → *Members* → *Invite*. Give them a role that can edit Workers and D1, such as *Administrator* or *Workers Admin* plus *D1 Admin*.
3. **Their machine:**
   ```bash
   git clone https://github.com/<owner>/hackathon-starter.git
   cd hackathon-starter
   npm install
   npm run migrate
   npm run dev
   ```
   To deploy, they run `npx wrangler login` with the invited account. If they belong to more than one Cloudflare account, they set `export CLOUDFLARE_ACCOUNT_ID=<id>` (or add `"account_id"` to `wrangler.jsonc`) so deploys go to the shared account.
4. **Secrets aren't in git.** Share keys out of band and have each person create their own `.dev.vars`. Production secrets live in Cloudflare (`wrangler secret put`).

Each person's local D1 is separate (it lives in `.wrangler/`). Everyone shares the remote database once the app is deployed.

## API

| Method & path | Body / query | Returns |
| --- | --- | --- |
| `GET /api/health` | | `{ ok, llm }` |
| `GET /api/datasets` | | `{ datasets: [{ name, label, columns, row_count, created_at }] }` |
| `POST /api/datasets` | `{ name, headers: string[] }` | `{ name, label, columns }` (table `csv_<name>`) |
| `POST /api/datasets/:name/rows` | `{ rows: string[][] }` (≤ 1000 per call) | `{ inserted }` |
| `GET /api/datasets/:name/rows` | `?q=&page=1&pageSize=25` | `{ columns, rows, total, page, pageSize }` |
| `DELETE /api/datasets/:name` | | `{ deleted }` |
| `POST /api/ask` | `{ table, question }` | `{ sql, columns, rows, answer, provider }` |
| `GET /api/entries` | `?limit=50` | `{ entries }` |
| `POST /api/entries` | `{ entries: [{ id, title, category, amount, note, created_at }] }` | `{ synced: id[] }` |
| `GET /api/charts/entries` | `?groupBy=category\|day&metric=count\|sum` | `{ data: [{ label, value }] }` |
| `GET /api/charts/datasets/:name` | `?groupBy=<column>&limit=12` | `{ data: [{ label, value }] }` |

## Extending it

- **A new chart:** add a GET route that returns `{ data: [{ label, value }] }` and render `<Chart url="/api/your-route" />`.
- **A new offline form:** copy `src/lib/outbox.ts` with a new object store, and add a matching `POST` route that does `INSERT OR IGNORE` by client id.
- **Changing the LLM:** everything goes through `complete()` in `worker/llm.ts`.

## Notes and limits

- **Generated SQL is checked before it runs.** It must be one statement starting with `SELECT` or `WITH`. Write and DDL keywords (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `PRAGMA`, `ATTACH`, …) and system tables are rejected. The query is then wrapped as `SELECT * FROM (<query>) LIMIT 200`. D1 has no read-only connection, so treat this as a guard for a demo, not a security boundary for untrusted users.
- **There is no auth.** Anyone with the URL can upload, read and delete data. Add [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) or your own auth before sharing anything sensitive.
- **CSV limits:** at most 100 columns (D1 allows 100 bound parameters per statement); everything is stored as `TEXT`. Use `CAST(col AS REAL)` for math.
- **Vite plugin version:** `@cloudflare/vite-plugin` is pinned to 1.x. Version 2 no longer reads `wrangler.jsonc` and needs a `cloudflare.config.ts` instead.

## Live app, brand and deploy notes

- Live at https://hearts.beston.one (Worker `hackathon-starter`, D1 `hackathon-starter-db`).
- Brand, mascot (Pip) and theme rules: see `docs/BRAND.md`. App and mascot names are set in `src/brand.ts`.
- `npm run deploy` bundles the built frontend into the Worker (`scripts/embed-assets.mjs` writes `.embed/`)
  instead of using Cloudflare's separate static-asset upload. Local dev (`npm run dev`) is unchanged.
