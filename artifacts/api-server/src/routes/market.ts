import { Router, type IRouter } from "express";
import { GetMarketPriceResponse, GetPriceHistoryResponse, GetPublicSettingsResponse } from "@workspace/api-zod";
import { getCurrentPrice, getRecentTicks, getOrCreateSettings } from "../lib/priceEngine";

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
  res.json(
    GetPublicSettingsResponse.parse({
      usdtDepositAddress: s.usdtDepositAddress ?? "",
    }),
  );
});

router.get("/market/history", async (_req, res): Promise<void> => {
  const ticks = await getRecentTicks(60);
  res.json(
    GetPriceHistoryResponse.parse(
      ticks.map((t) => ({
        timestamp: t.createdAt.toISOString(),
        buyPrice: Number(t.buyPrice),
        sellPrice: Number(t.sellPrice),
      })),
    ),
  );
});

export default router;
