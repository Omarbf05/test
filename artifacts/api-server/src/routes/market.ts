import { Router, type IRouter } from "express";
import { GetMarketPriceResponse, GetPublicSettingsResponse } from "@workspace/api-zod";
import { db, paymentMethodsTable } from "@workspace/db";
import { and, asc, eq, or } from "drizzle-orm";
import { getCurrentPrice, getOrCreateSettings } from "../lib/priceEngine";

const router: IRouter = Router();

// Always derive the visible payment-method codes from the payment_methods table
// so that the user UI is in sync with whatever the admin has configured. The
// legacy comma-separated columns in price_settings are kept for back-compat
// only and are no longer the source of truth.
async function activeMethodCodes(type: "buy" | "sell"): Promise<string[]> {
  const rows = await db
    .select({ code: paymentMethodsTable.code })
    .from(paymentMethodsTable)
    .where(
      and(
        eq(paymentMethodsTable.isActive, true),
        or(eq(paymentMethodsTable.kind, type), eq(paymentMethodsTable.kind, "both"))!,
      ),
    )
    .orderBy(asc(paymentMethodsTable.sortOrder), asc(paymentMethodsTable.id));
  return rows.map((r) => r.code);
}

router.get("/market/price", async (_req, res): Promise<void> => {
  const p = await getCurrentPrice();
  res.json(
    GetMarketPriceResponse.parse({
      buyPrice: p.buyPrice,
      sellPrice: p.sellPrice,
      source: p.source,
      updatedAt: p.updatedAt.toISOString(),
    }),
  );
});

router.get("/market/public-settings", async (_req, res): Promise<void> => {
  const s = await getOrCreateSettings();
  const p = await getCurrentPrice();
  const [buyCodes, sellCodes] = await Promise.all([
    activeMethodCodes("buy"),
    activeMethodCodes("sell"),
  ]);
  res.json(
    GetPublicSettingsResponse.parse({
      buyEnabled: s.buyEnabled,
      sellEnabled: s.sellEnabled,
      paymentMethodsBuy: buyCodes,
      paymentMethodsSell: sellCodes,
      minOrderLyd: Number(s.minOrderLyd),
      maxOrderLyd: Number(s.maxOrderLyd),
      usdtDepositAddress: s.usdtDepositAddress ?? "",
      bankInstructions: s.bankInstructions ?? "",
      buyPrice: p.buyPrice,
      sellPrice: p.sellPrice,
      bankTransferBuyMarkup: Number(s.bankTransferBuyMarkup),
      supportPhone: s.supportPhone ?? "",
      supportWhatsapp: s.supportWhatsapp ?? "",
      supportEmail: s.supportEmail ?? "",
    }),
  );
});

export default router;
