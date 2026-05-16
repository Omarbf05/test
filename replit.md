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

- **DinarX Mobile (Expo)** — standalone artifact at `artifacts/dinarx-mobile`. Same Arabic/RTL dark theme and `#0EA5E9` brand as the web sibling. Talks to the shared API using bearer tokens (no cookies on mobile). Routes live under `/api/auth/mobile/*` (`register`, `login`, `logout`, `me`). Tokens are SHA-256 hashed and stored in `mobile_tokens` (see `artifacts/api-server/src/lib/mobileTokens.ts`). On boot `AuthContext` hydrates token + user from `AsyncStorage`, then calls `getMobileSession` to validate against the server and signs out automatically if the token is revoked/invalid.
- **Bearer auth is stateless** — the middleware in `app.ts` resolves `Authorization: Bearer <token>` to a user id and attaches it to `req.bearerUserId` (typed via `declare global { namespace Express { interface Request { bearerUserId? } } }` in `lib/auth.ts`). It never mutates `req.session`, so bearer requests don't create cookie sessions, can't be fixated, and `/auth/mobile/logout` (which revokes the token) fully ends mobile auth. `requireUser` and `getSessionUserId` accept either `req.session.userId` (web) or `req.bearerUserId` (mobile); `requireAdmin` is cookie-only.
- **End-user auth** — phone (`+2189X XXXXXXX`, normalized via `normalizePhone`) + bcrypt password. Routes: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`. Session cookie name `dinarx.sid`. `app.ts` mounts `requireUser` on every `/api/*` path except the public ones (`healthz`, `auth/*`, `market/*`, `admin*`). User+wallet creation is wrapped in a single `db.transaction(...)`. `loginAs()` always calls `req.session.regenerate()` before assigning the role id (defends against fixation), and `fullLogout()` calls `req.session.destroy()` and clears the cookie. `ensureWallet(userId)` is called defensively at the top of user-data routes so a partial state never produces 500s.
- **Admin auth** — `ensureAdminUser()` only **creates** the admin row when one is missing AND `BOOTSTRAP_ADMIN_PASSWORD` is set; it never rewrites the password on subsequent boots (prevents source-code-based account takeover). All `/api/admin/*` routes are gated by `requireAdmin` (same session cookie, separate `adminUserId` field). Login at `/api/auth/admin/login`, logout at `/api/auth/admin/logout`. The frontend `/admin/*` routes redirect to `/admin/login` on 401.
- **Hidden margin** — the public `/api/market/price` returns `buyPrice = apiPrice * (1 + buyMarginPercent/100)` and `sellPrice = apiPrice` (raw API price; sells take no margin). Margin parameters and `marginLyd` are only visible through `/api/admin/*`.
- **Configurable USDT TRC20 deposit address** — stored in `priceSettings.usdtDepositAddress`. Admin edits it on `/admin/price-engine`. Public `GET /api/market/public-settings` exposes only the address (no margin/secret). The Deposit page disables the USDT tab and shows "إيداع متوقّف" when the address is empty.
- **Floos pricing** — `priceEngine.fetchExternalPrice` calls the URL stored in `priceSettings.floosApiUrl` with `Authorization: Bearer ${FLOOS_API_TOKEN}`. The URL is admin-configurable in `/admin/price-engine`. On any fetch failure the engine falls back to the most recent `price_ticks` row, then to a synthetic price.
- **Telegram bot** — `lib/telegram.ts` handles outbound notifications (new orders, status changes) and an inbound webhook for admin commands. On startup `registerTelegramWebhook(publicBaseUrl)` calls Telegram `setWebhook` against `/api/telegram/webhook` using a `secret_token` derived from `sha256(TELEGRAM_BOT_TOKEN)`. The webhook handler in `routes/telegram.ts` validates that secret via the `X-Telegram-Bot-Api-Secret-Token` header AND that `msg.chat.id === TELEGRAM_ADMIN_CHAT_ID` before honouring any command — so only the admin chat can drive the bot. Commands: `/close` or "اغلاق يومي" (today's report), `/yesterday` or "اغلاق امس" (yesterday), `/help`. Arabic input is normalized (hamza folding + diacritics stripped) before matching. The daily-close report aggregates `orders` for the Africa/Tripoli day window (UTC+2 fixed) and shows: buy/sell counts, completed counts, LYD in/out, USDT in/out, net LYD, net USDT, pending+rejected counts.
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
