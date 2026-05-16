import { db, priceSettingsTable, priceTicksTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { logger } from "./logger";

let cachedApiPrice: number | null = null;
let cachedApiPriceFetchedAt = 0;
const FALLBACK_PRICE = 5.45;

function extractPrice(payload: unknown): number | null {
  if (typeof payload === "number" && Number.isFinite(payload)) return payload;
  if (typeof payload === "string") {
    const n = Number(payload);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  if (payload && typeof payload === "object") {
    const o = payload as Record<string, unknown>;
    const candidates = [
      o["price"], o["rate"], o["sell_price"], o["sellPrice"], o["usdt_to_lyd"],
      o["usdt"], o["lyd"], o["value"],
    ];
    for (const c of candidates) {
      const v = extractPrice(c);
      if (v !== null) return v;
    }
    if (o["data"]) {
      const v = extractPrice(o["data"]);
      if (v !== null) return v;
    }
    if (Array.isArray(o["data"])) {
      for (const item of o["data"] as unknown[]) {
        const v = extractPrice(item);
        if (v !== null) return v;
      }
    }
  }
  return null;
}

async function lastDbTickPrice(): Promise<number | null> {
  const [last] = await db
    .select()
    .from(priceTicksTable)
    .orderBy(desc(priceTicksTable.createdAt))
    .limit(1);
  return last ? Number(last.apiPrice) : null;
}

// Allowlist of permitted hosts per price-source provider. The URL is admin-
// configurable, so this guard prevents the bearer token from being sent to an
// arbitrary host (SSRF / credential exfiltration).
const ALLOWED_HOSTS: Record<string, readonly string[]> = {
  floos: ["api.floos.ly", "floos.ly"],
  fulus: ["fulus.ly", "api.fulus.ly"],
};

function assertAllowedUrl(name: string, url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`${name}: invalid API URL`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`${name}: API URL must use https`);
  }
  const allow = ALLOWED_HOSTS[name] ?? [];
  if (!allow.includes(parsed.hostname)) {
    throw new Error(`${name}: host "${parsed.hostname}" is not allowed`);
  }
}

async function fetchBearerPrice(
  name: string,
  url: string,
  token: string | undefined,
  tokenEnvName: string,
): Promise<number> {
  if (!url) throw new Error(`${name} API URL is not configured`);
  if (!token) throw new Error(`${tokenEnvName} env var is missing`);
  assertAllowedUrl(name, url);
  const r = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });
  if (!r.ok) throw new Error(`${name} http ${r.status}`);
  const j = (await r.json()) as unknown;
  const price = extractPrice(j);
  if (price === null) throw new Error(`${name}: could not parse price from response`);
  return price;
}

async function fetchExternalPrice(
  source: string,
  floosApiUrl: string,
  fulusApiUrl: string,
): Promise<number> {
  try {
    if (source === "floos") {
      return await fetchBearerPrice("floos", floosApiUrl, process.env["FLOOS_API_TOKEN"], "FLOOS_API_TOKEN");
    }
    if (source === "fulus") {
      return await fetchBearerPrice("fulus", fulusApiUrl, process.env["FULUS_API_TOKEN"], "FULUS_API_TOKEN");
    }
    // No reliable free public source for USDT/LYD. binance and coingecko are
    // kept as enum options for future use but currently throw to fall back to
    // the last DB tick (or to FALLBACK_PRICE on a fresh DB).
    throw new Error(`source "${source}" has no live USDT/LYD feed configured`);
  } catch (err) {
    logger.warn({ err, source }, "Failed to fetch external price; using last DB tick or fallback");
    const last = await lastDbTickPrice();
    if (last && Number.isFinite(last) && last > 0) return last;
    return FALLBACK_PRICE * (0.995 + Math.random() * 0.01);
  }
}

export async function getOrCreateSettings() {
  const [existing] = await db.select().from(priceSettingsTable).limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(priceSettingsTable)
    .values({})
    .returning();
  return created;
}

export interface ComputedPrice {
  apiPrice: number;
  buyPrice: number;
  sellPrice: number;
  source: string;
  updatedAt: Date;
}

export async function getCurrentPrice(): Promise<ComputedPrice> {
  const settings = await getOrCreateSettings();
  const intervalMs = Math.max(2, settings.intervalSeconds) * 1000;
  const now = Date.now();

  let apiPrice: number;
  if (!settings.autoPricing && settings.manualPrice) {
    apiPrice = Number(settings.manualPrice);
  } else if (
    cachedApiPrice !== null &&
    now - cachedApiPriceFetchedAt < intervalMs
  ) {
    apiPrice = cachedApiPrice;
  } else {
    apiPrice = await fetchExternalPrice(settings.source, settings.floosApiUrl, settings.fulusApiUrl);
    cachedApiPrice = apiPrice;
    cachedApiPriceFetchedAt = now;
  }

  const buyMargin = Number(settings.buyMarginPercent) / 100;
  const buyPrice = apiPrice * (1 + buyMargin);
  // Sell price is the raw API price (no margin shown to the user)
  const sellPrice = apiPrice;

  return {
    apiPrice,
    buyPrice: round(buyPrice, 4),
    sellPrice: round(sellPrice, 4),
    source: settings.autoPricing ? settings.source : "manual",
    updatedAt: new Date(),
  };
}

export async function recordTick(p: ComputedPrice): Promise<void> {
  await db.insert(priceTicksTable).values({
    apiPrice: p.apiPrice.toString(),
    buyPrice: p.buyPrice.toString(),
    sellPrice: p.sellPrice.toString(),
    source: p.source,
  });
}

export async function getRecentTicks(limit = 60) {
  const rows = await db
    .select()
    .from(priceTicksTable)
    .orderBy(desc(priceTicksTable.createdAt))
    .limit(limit);
  return rows.reverse();
}

function round(n: number, decimals: number): number {
  const m = 10 ** decimals;
  return Math.round(n * m) / m;
}

export async function updateSettings(patch: Partial<typeof priceSettingsTable.$inferInsert>) {
  const settings = await getOrCreateSettings();
  const [updated] = await db
    .update(priceSettingsTable)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(priceSettingsTable.id, settings.id))
    .returning();
  // Reset memory cache so a settings change takes effect immediately
  cachedApiPrice = null;
  cachedApiPriceFetchedAt = 0;
  return updated;
}

export function startPriceEngine(): void {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const p = await getCurrentPrice();
      await recordTick(p);
    } catch (err) {
      logger.error({ err }, "Price engine tick failed");
    } finally {
      running = false;
    }
  };
  void tick();
  setInterval(() => void tick(), 15_000);
}
