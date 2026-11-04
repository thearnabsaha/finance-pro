# Finance Pro

Finance Pro is the Postgres edition of Arnab Finance: the same Next.js 16 (App Router) expense tracker, pages and design, with all data in a Neon Postgres database instead of a Google Sheet. It is built on the "receipt" design system: DM Sans and Geist Mono, warm off-white and black, dark mode. Every amount is shown in both INR and EUR.

## Run
```bash
npm install
cp .env.example .env.local   # set DATABASE_URL; with no DATABASE_URL the app runs in demo mode
npm run db:migrate           # creates the tables (idempotent)
npm run dev                  # http://localhost:3000
npm run build && npm start   # production
```

## Landing page
Signed-out visitors to `/` get a public marketing page (`app/(landing)/welcome`, served at `/` by a rewrite in `proxy.ts`; also reachable at `/welcome`). Signed in, `/` is the dashboard as before, so the PWA `start_url`, MCP and every link are unchanged. The installed PWA skips the landing page and opens `/login`. The preview uses invented sample numbers only and reads no data. The OG image is `public/og.png`.

## Pages
Dashboard `/` · Expenses `/expenses` · Income `/income` · Balances and transfers `/balances` · Net worth `/net-worth` · Loans `/loans` · Budgets `/budgets`.
Every page has a month switcher (`?m=yyyy-MM`). The CSV export is at `/api/export?kind=expense|income|transfers&m=yyyy-MM`.

## EUR rate
EUR = INR / rate. Resolution order: a saved rate (navbar rate chip or MCP `set_exchange_rate`, stored in the `settings` table), then today's market rate from open.er-api.com (cached for a day), then the default 106.76.

## Database
Neon Postgres via `@neondatabase/serverless` (HTTP driver, works on Vercel functions). Schema lives in `db/migrations/*.sql`, applied by `npm run db:migrate` (tracked in `schema_migrations`).

| Table | What it holds (old sheet tab) |
|---|---|
| `entries` | Expense + income log rows (`kind` = expense/income): date, category, sub-category, name, details, note, country, amount, paid-from type/account. ₹/€/month are computed, never stored. |
| `accounts` | Banks, wallets, cards and hand-typed assets (Live balances + Net Worth + Credit Cards): type, currency, opening, counted-from, card limit, due day, low-balance alert, net-worth-only flag |
| `transfers` | Own-account transfers, card bill payments, loan repayments |
| `loans` | Loans (scheduled or informal with an outstanding amount) and paid installments |
| `emi_plans`, `emi_schedule` | The bank's EMI schedule (old Loan tab) used for EMI reminders |
| `budgets` | Monthly budget per category (India ₹, Germany €) |
| `settings` | Key/value (`rate`, `rate_source`) |

Accounts and loans are edited in the app (pencil buttons on Live balances and Loans, plus “+ Account” / “+ Loan”) or with the MCP tools `save_account`, `save_loan`, `set_emi_paid`.

## Login
When `APP_PASSWORD` is set, every page and `/api/*` route needs a session. `/login` asks for a username (`APP_USERNAME`) and password (`APP_PASSWORD`); both are compared in constant time and only that exact pair is accepted (empty fields and any other combination get an error). The session is a signed (HS256, `SESSION_SECRET`), httpOnly, 30-day cookie, checked in `proxy.ts`. At most 5 failed attempts per IP per 15 minutes (per server instance). Public paths: `/login`, `/offline`, the manifest, icons, `sw.js`, and `/api/mcp`, which has its own bearer auth.

## Caching

All tables are read in one round trip and kept in the Next data cache (tag `db`). Every write from the app or the MCP tools expires the tag, and the header Refresh button does too, so reads are fast and never stale for changes made through the app. Direct SQL edits show up after Refresh (or within 6 hours). Set `DB_DEBUG=1` to log each real database read.

## Currency (₹ / €)

The ₹/€ switch on the dashboard and the Expenses/Income pages picks the big number; the other currency stays as the small line. The choice is saved in `localStorage` (plus a `ccy` cookie), default ₹, and applied before paint by an inline script that sets `html[data-ccy]`; amounts render both spans and CSS shows one, so server components need no re-render.

- Income/expense entries: each entry is converted at the **ECB reference rate of its own date** (Frankfurter API, `api.frankfurter.dev`, free, no key, cached 24 h, tag `fx`; weekends/holidays use the last published rate). € totals and category breakdowns are the sum of the per-entry € values. If the API is unreachable or a date is newer than 7 days past the last fix, the current app rate is used and the tooltip says so.
- Balances, net worth and debt are point-in-time and use **today's** rate (the rate chip); the tooltip says so.
- ₹ figures convert € entries at the single current app rate.

## Reminders

Built in `lib/finance.ts › buildReminders` (dashboard card + MCP `get_reminders`):

- **Loan EMI**: the next unpaid row of each EMI schedule (`emi_plans`/`emi_schedule`), falling back to loans with an EMI. A warning if the debit account can't cover it.
- **Card bills**: for cards that owe money and have a due day (`accounts.due_day`). Cards without a due day are listed in one "Due date unknown" line. No date is guessed.
- **Low balance** (`accounts.low_balance`), **budgets** at 90%+ this month, **pending to collect** (receivables).
- Urgency: ≤2 days danger, ≤7 warn.

## PWA
- `app/manifest.ts`: "Finance Pro" / "Finance Pro", standalone, theme `#070707`, any and maskable icons at 192 and 512, plus `apple-touch-icon.png`. To regenerate the icons: `node scripts/gen-icons.mjs`.
- `public/sw.js`: a hand-written service worker, registered in production builds only. It precaches the app shell and `/offline`, serves `_next/static` and icons cache-first, and loads pages network-first, falling back to the last viewed copy (up to 30) and then to `/offline`. It's registered as `/sw.js?v=<commit>`, so every deploy installs a new worker (skipWaiting + clients.claim, old caches purged).
- New deploys: the bundle carries `NEXT_PUBLIC_BUILD_ID` (commit SHA) and `/api/version` (no-store) returns the live one. The app checks on focus, on returning to the tab, on bfcache restore and every 10 min: after being away >30 s it reloads straight away, otherwise it shows "New version available · Reload". It never caches `/api/*` or `/login`, and clears its page cache on sign out.
- Install hint (Android/desktop `beforeinstallprompt`, iOS "Add to Home Screen" tip), `viewport-fit=cover` with safe-area padding, and a bottom tab bar on mobile.

## MCP server (`/api/mcp`)
This is a stateless Streamable HTTP MCP endpoint (official `@modelcontextprotocol/sdk`, JSON responses) that sits inside the app and needs `Authorization: Bearer $MCP_TOKEN`. In production it refuses all requests when `MCP_TOKEN` is unset.

Tools: `get_dashboard`, `list_expenses`, `list_income`, `add_expense`, `add_income`, `add_split_bill`, `quick_add`, `update_entry`, `delete_entry`, `get_balances`, `get_net_worth`, `list_transfers`, `add_transfer`, `get_budgets`, `set_budget`, `get_loans`, `loan_payoff`, `get_reminders`, `get_exchange_rate`, `set_exchange_rate`, `list_categories`, `refresh_data`, `save_account`, `save_loan`, `set_emi_paid` (25 tools; call `refresh_data` after editing the database directly). Outputs are markdown tables with INR and EUR.

Test it locally: start the app (`npm run dev` or `npm start`), then run `node scripts/test-mcp.mjs http://localhost:3000`. Set `MCP_TOKEN=...` in your shell if the server has one. The test adds an entry and deletes it again, then adds a split bill, a budget and a rate change. Run it against demo data only.

Add it to a client:
- URL: `https://<your-domain>/api/mcp`, transport Streamable HTTP, header `Authorization: Bearer <MCP_TOKEN>`.
- Generic JSON config: `{"mcpServers":{"finance":{"url":"https://<domain>/api/mcp","headers":{"Authorization":"Bearer <MCP_TOKEN>"}}}}`
- Grok Bot: add a custom MCP connector with that URL and the bearer header.

## Deploy to Vercel
1. Push this repo to GitHub (or run `vercel` from the CLI with a token: `npx vercel --token $VERCEL_TOKEN`).
2. Import it in Vercel (Hobby is enough). The framework (Next.js) is auto-detected; `vercel.json` pins the region to `bom1`.
3. Under Project → Settings → Environment Variables, add `DATABASE_URL` (Neon pooled string), `APP_USERNAME`, `APP_PASSWORD`, `SESSION_SECRET` and `MCP_TOKEN`.
4. Run `npm run db:migrate` once against that database.
5. Deploy, open `https://<domain>/login`, and install it from the browser menu ("Install app" / "Add to Home Screen").
6. Add `https://<domain>/api/mcp` with the bearer token to your MCP client.

## No secrets
The demo data is fake. Never commit `.env*` files (gitignored, except `.env.example`).
