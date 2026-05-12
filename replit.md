# DinarX

Arabic/RTL fintech web app for trading USDT against the Libyan Dinar. Company-controlled exchange with hidden admin margin layered on top of a live API price feed (CoinGecko/Binance), with a user panel and an admin panel.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` (Postgres), `SESSION_SECRET` (express-session), `FLOOS_API_TOKEN` (bearer for Floos source)
- Optional env (one-shot): `BOOTSTRAP_ADMIN_PASSWORD` — set ONCE on first boot to seed the admin row, then unset. `ADMIN_EMAIL` / `ADMIN_NAME` override the defaults.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

- **End-user auth** — phone (`+2189X XXXXXXX`, normalized via `normalizePhone`) + bcrypt password. Routes: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`. Session cookie name `dinarx.sid`. `app.ts` mounts `requireUser` on every `/api/*` path except the public ones (`healthz`, `auth/*`, `market/*`, `admin*`). User+wallet creation is wrapped in a single `db.transaction(...)`. `loginAs()` always calls `req.session.regenerate()` before assigning the role id (defends against fixation), and `fullLogout()` calls `req.session.destroy()` and clears the cookie. `ensureWallet(userId)` is called defensively at the top of user-data routes so a partial state never produces 500s.
- **Admin auth** — `ensureAdminUser()` only **creates** the admin row when one is missing AND `BOOTSTRAP_ADMIN_PASSWORD` is set; it never rewrites the password on subsequent boots (prevents source-code-based account takeover). All `/api/admin/*` routes are gated by `requireAdmin` (same session cookie, separate `adminUserId` field). Login at `/api/auth/admin/login`, logout at `/api/auth/admin/logout`. The frontend `/admin/*` routes redirect to `/admin/login` on 401.
- **Hidden margin** — the public `/api/market/price` returns `buyPrice = apiPrice * (1 + buyMarginPercent/100)` and `sellPrice = apiPrice` (raw API price; sells take no margin). Margin parameters and `marginLyd` are only visible through `/api/admin/*`.
- **Configurable USDT TRC20 deposit address** — stored in `priceSettings.usdtDepositAddress`. Admin edits it on `/admin/price-engine`. Public `GET /api/market/public-settings` exposes only the address (no margin/secret). The Deposit page disables the USDT tab and shows "إيداع متوقّف" when the address is empty.
- **Floos pricing** — `priceEngine.fetchExternalPrice` calls the URL stored in `priceSettings.floosApiUrl` with `Authorization: Bearer ${FLOOS_API_TOKEN}`. The URL is admin-configurable in `/admin/price-engine`. On any fetch failure the engine falls back to the most recent `price_ticks` row, then to a synthetic price.
- **Atomic money movement** — `trade/buy`, `trade/sell`, and admin `approve` wrap balance read + wallet update + transaction insert in a single `db.transaction(...)` with `SELECT ... FOR UPDATE` row locks to prevent races / overspending.
- **Price engine** — ticks every 15s in the background (`startPriceEngine()`), cached per `intervalSeconds` setting, falls back to a synthetic price if the external feed errors.

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
