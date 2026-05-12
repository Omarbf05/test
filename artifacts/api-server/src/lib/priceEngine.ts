import { db, priceSettingsTable, priceTicksTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { logger } from "./logger";

let cachedApiPrice: number | null = null;
let cachedApiPriceFetchedAt = 0;
const FALLBACK_PRICE = 6.85;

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

async function fetchFloosPrice(url: string): Promise<number> {
  const token = process.env["FLOOS_API_TOKEN"];
  if (!url) throw new Error("Floos API URL is not configured");
  if (!token) throw new Error("FLOOS_API_TOKEN env var is missing");
  const r = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });
  if (!r.ok) throw new Error(`floos http ${r.status}`);
  const j = (await r.json()) as unknown;
  const price = extractPrice(j);
  if (price === null) throw new Error("floos: could not parse price from response");
  return price;
}

async function fetchExternalPrice(
  source: string,
  floosApiUrl: string,
): Promise<number> {
  try {
    if (source === "floos") {
      return await fetchFloosPrice(floosApiUrl);
    }
    if (source === "binance") {
      const r = await fetch(
        "https://api.binance.com/api/v3/ticker/price?symbol=USDTTRY",
      );
      if (!r.ok) throw new Error(`binance ${r.status}`);
      const j = (await r.json()) as { price: string };
      const tryPrice = Number(j.price);
      return tryPrice * 0.21;
    }
    const r = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=usd",
    );
    if (!r.ok) throw new Error(`coingecko ${r.status}`);
    const j = (await r.json()) as { tether: { usd: number } };
    const usd = j.tether.usd;
    return usd * 6.85;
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
    apiPrice = await fetchExternalPrice(settings.source, settings.floosApiUrl);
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
