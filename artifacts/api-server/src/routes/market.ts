import { Router, type IRouter } from "express";
import { GetMarketPriceResponse, GetPriceHistoryResponse } from "@workspace/api-zod";
import { getCurrentPrice, getRecentTicks } from "../lib/priceEngine";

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
