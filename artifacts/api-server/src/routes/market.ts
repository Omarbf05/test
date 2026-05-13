import { Router, type IRouter } from "express";
import { GetMarketPriceResponse, GetPublicSettingsResponse } from "@workspace/api-zod";
import { getCurrentPrice, getOrCreateSettings } from "../lib/priceEngine";

const router: IRouter = Router();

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
  const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
  res.json(
    GetPublicSettingsResponse.parse({
      buyEnabled: s.buyEnabled,
      sellEnabled: s.sellEnabled,
      paymentMethodsBuy: split(s.paymentMethodsBuy),
      paymentMethodsSell: split(s.paymentMethodsSell),
      minOrderLyd: Number(s.minOrderLyd),
      maxOrderLyd: Number(s.maxOrderLyd),
      usdtDepositAddress: s.usdtDepositAddress ?? "",
      bankInstructions: s.bankInstructions ?? "",
      buyPrice: p.buyPrice,
      sellPrice: p.sellPrice,
      bankTransferBuyMarkup: Number(s.bankTransferBuyMarkup),
    }),
  );
});

export default router;
