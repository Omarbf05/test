import { Router, type IRouter } from "express";
import { db, ordersTable } from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";
import {
  CreateOrderBody,
  ListMyOrdersResponse,
  GetMyOrderParams,
  GetMyOrderResponse,
} from "@workspace/api-zod";
import { getSessionUserId } from "../lib/auth";
import { generateOrderCode, serializeOrder, findAttachment } from "../lib/orders";
import { getCurrentPrice, getOrCreateSettings } from "../lib/priceEngine";

const router: IRouter = Router();

router.post("/orders", async (req, res): Promise<void> => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = parsed.data;
  const userId = getSessionUserId(req);
  const settings = await getOrCreateSettings();

  if (data.type === "buy" && !settings.buyEnabled) {
    res.status(400).json({ error: "شراء USDT متوقّف مؤقّتاً" });
    return;
  }
  if (data.type === "sell" && !settings.sellEnabled) {
    res.status(400).json({ error: "بيع USDT متوقّف مؤقّتاً" });
    return;
  }

  const allowed = (data.type === "buy" ? settings.paymentMethodsBuy : settings.paymentMethodsSell)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!allowed.includes(data.paymentMethod)) {
    res.status(400).json({ error: "وسيلة الدفع غير متاحة" });
    return;
  }

  const price = await getCurrentPrice();
  // Pricing rule:
  //   SELL                         → rate = sellPrice (raw API price)
  //   BUY via bank_transfer        → rate = sellPrice + bankTransferBuyMarkup (absolute LYD)
  //   BUY via other payment method → rate = buyPrice (sellPrice + buyMarginPercent%)
  let rate: number;
  if (data.type === "sell") {
    rate = price.sellPrice;
  } else if (data.paymentMethod === "bank_transfer") {
    const markup = Number(settings.bankTransferBuyMarkup) || 0;
    rate = +(price.sellPrice + markup).toFixed(4);
  } else {
    rate = price.buyPrice;
  }
  const minLyd = Number(settings.minOrderLyd);
  const maxLyd = Number(settings.maxOrderLyd);

  let amountLyd: number;
  let amountUsdt: number;
  if (data.type === "buy") {
    if (!data.amountLyd || data.amountLyd <= 0) {
      res.status(400).json({ error: "أدخل المبلغ بالدينار" });
      return;
    }
    amountLyd = data.amountLyd;
    amountUsdt = +(amountLyd / rate).toFixed(4);
  } else {
    if (!data.amountUsdt || data.amountUsdt <= 0) {
      res.status(400).json({ error: "أدخل كمية USDT" });
      return;
    }
    amountUsdt = data.amountUsdt;
    amountLyd = +(amountUsdt * rate).toFixed(4);
  }

  if (amountLyd < minLyd) {
    res.status(400).json({ error: `الحد الأدنى للطلب ${minLyd} د.ل` });
    return;
  }
  if (amountLyd > maxLyd) {
    res.status(400).json({ error: `الحد الأعلى للطلب ${maxLyd} د.ل` });
    return;
  }

  // Buy → must include payment proof attachment
  if (data.type === "buy") {
    if (!data.proofAttachmentId) {
      res.status(400).json({ error: "يجب رفع إثبات الدفع" });
      return;
    }
    const a = await findAttachment(data.proofAttachmentId);
    if (!a) {
      res.status(400).json({ error: "إثبات الدفع غير موجود" });
      return;
    }
    if (a.uploadedByUserId !== userId) {
      res.status(403).json({ error: "لا يمكن استخدام مرفق ليس ملكك" });
      return;
    }
  }

  // Sell → must include bank details
  if (data.type === "sell") {
    if (!data.bankName || !data.bankAccountName || !data.bankAccountNumber) {
      res.status(400).json({ error: "أكمل بيانات الحساب البنكي" });
      return;
    }
  }

  const ip = (req.headers["x-forwarded-for"]?.toString().split(",")[0].trim()) || req.ip || null;
  const ua = req.headers["user-agent"]?.toString().slice(0, 500) ?? null;

  const [created] = await db
    .insert(ordersTable)
    .values({
      orderCode: generateOrderCode(),
      userId,
      type: data.type,
      status: "pending",
      amountLyd: amountLyd.toString(),
      amountUsdt: amountUsdt.toString(),
      rate: rate.toString(),
      paymentMethod: data.paymentMethod,
      proofAttachmentId: data.proofAttachmentId ?? null,
      bankName: data.bankName ?? null,
      bankAccountName: data.bankAccountName ?? null,
      bankAccountNumber: data.bankAccountNumber ?? null,
      bankIban: data.bankIban ?? null,
      bankPhone: data.bankPhone ?? null,
      bankProofAttachmentId: data.bankProofAttachmentId ?? null,
      cryptoTxHash: data.cryptoTxHash ?? null,
      notes: data.notes ?? null,
      ipAddress: ip,
      userAgent: ua,
    })
    .returning();

  res.status(201).json(serializeOrder(created));
});

router.get("/orders", async (req, res): Promise<void> => {
  const userId = getSessionUserId(req);
  const rows = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.userId, userId))
    .orderBy(desc(ordersTable.createdAt));
  res.json(ListMyOrdersResponse.parse(rows.map(serializeOrder)));
});

router.get("/orders/:id", async (req, res): Promise<void> => {
  const params = GetMyOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const userId = getSessionUserId(req);
  const [row] = await db
    .select()
    .from(ordersTable)
    .where(and(eq(ordersTable.id, params.data.id), eq(ordersTable.userId, userId)));
  if (!row) {
    res.status(404).json({ error: "غير موجود" });
    return;
  }
  res.json(GetMyOrderResponse.parse(serializeOrder(row)));
});

export default router;
