# DinarX

Arabic/RTL fintech web app for trading USDT against the Libyan Dinar. Company-controlled exchange with hidden admin margin layered on top of a live API price feed (CoinGecko/Binance), with a user panel and an admin panel.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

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

- **Single demo user** — `ensureDemoUser()` in `artifacts/api-server/src/lib/currentUser.ts` auto-creates one user (`+218910000001` "أحمد المهدي") and treats it as the current user for every `/api` request. There is no auth layer; the admin panel is just a different route, intentional for the demo.
- **Hidden margin** — the public `/api/market/price` returns only `buyPrice = apiPrice * (1 + buyMarginPercent/100)` and `sellPrice = apiPrice * (1 - sellMarginPercent/100)`. Margin parameters and `marginLyd` are only visible through `/api/admin/*`.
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
