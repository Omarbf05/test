import { Router, type IRouter } from "express";
import { db, ordersTable, paymentMethodsTable, usersTable } from "@workspace/db";
import { and, desc, eq, or } from "drizzle-orm";
import {
  CreateOrderBody,
  ListMyOrdersResponse,
  GetMyOrderParams,
  GetMyOrderResponse,
} from "@workspace/api-zod";
import { getSessionUserId } from "../lib/auth";
import { generateOrderCode, serializeOrder, findAttachment } from "../lib/orders";
import { getCurrentPrice, getOrCreateSettings } from "../lib/priceEngine";
import { notifyAdminOrderCreated } from "../lib/telegram";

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

  // For BUY orders the user picks a payment method (sahel/bank_transfer/…)
  // which drives pricing. For SELL orders we no longer ask — the user already
  // gives us their bank info in the form — so we default to "bank_transfer"
  // server-side and skip the lookup.
  let method: typeof paymentMethodsTable.$inferSelect | null = null;
  if (data.type === "buy") {
    if (!data.paymentMethod) {
      res.status(400).json({ error: "اختر وسيلة الدفع" });
      return;
    }
    const [m] = await db
      .select()
      .from(paymentMethodsTable)
      .where(
        and(
          eq(paymentMethodsTable.code, data.paymentMethod),
          eq(paymentMethodsTable.isActive, true),
          or(eq(paymentMethodsTable.kind, data.type), eq(paymentMethodsTable.kind, "both"))!,
        ),
      );
    if (!m) {
      res.status(400).json({ error: "وسيلة الدفع غير متاحة" });
      return;
    }
    method = m;
  }

  const price = await getCurrentPrice();
  // Pricing rule (driven by the method's priceMode for buy):
  //   SELL                                 → rate = sellPrice (raw API price)
  //   BUY with priceMode=bank_transfer     → rate = sellPrice + bankTransferBuyMarkup (absolute LYD)
  //   BUY with priceMode=regular           → rate = buyPrice (sellPrice + buyMarginPercent%)
  let rate: number;
  if (data.type === "sell") {
    rate = price.sellPrice;
  } else if (method && method.priceMode === "bank_transfer") {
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

  // Buy → must include BOTH payment proof and a wallet screenshot.
  // We re-check ownership of each attachment so a user can't smuggle in
  // another customer's uploaded file by guessing its id.
  if (data.type === "buy") {
    if (!data.proofAttachmentId) {
      res.status(400).json({ error: "يجب رفع صورة إيصال الحوالة البنكية" });
      return;
    }
    const proof = await findAttachment(data.proofAttachmentId);
    if (!proof) {
      res.status(400).json({ error: "إثبات الدفع غير موجود" });
      return;
    }
    if (proof.uploadedByUserId !== userId) {
      res.status(403).json({ error: "لا يمكن استخدام مرفق ليس ملكك" });
      return;
    }
    if (!data.walletProofAttachmentId) {
      res.status(400).json({ error: "يجب رفع صورة عنوان محفظتك (TRC20)" });
      return;
    }
    const wallet = await findAttachment(data.walletProofAttachmentId);
    if (!wallet) {
      res.status(400).json({ error: "صورة المحفظة غير موجودة" });
      return;
    }
    if (wallet.uploadedByUserId !== userId) {
      res.status(403).json({ error: "لا يمكن استخدام مرفق ليس ملكك" });
      return;
    }
  }

  // Sell → must include bank details AND a screenshot of the user's USDT
  // transfer. The screenshot is our manual fallback when the on-chain TX hash
  // hasn't been provided yet or hasn't been confirmed by us; admin compares
  // both before releasing LYD.
  if (data.type === "sell") {
    if (!data.cryptoProofAttachmentId) {
      res.status(400).json({ error: "يجب رفع صورة تحويل USDT" });
      return;
    }
    const cryptoProof = await findAttachment(data.cryptoProofAttachmentId);
    if (!cryptoProof) {
      res.status(400).json({ error: "صورة تحويل USDT غير موجودة" });
      return;
    }
    if (cryptoProof.uploadedByUserId !== userId) {
      res.status(403).json({ error: "لا يمكن استخدام مرفق ليس ملكك" });
      return;
    }
  }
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
      paymentMethod: data.type === "sell" ? "bank_transfer" : data.paymentMethod!,
      proofAttachmentId: data.proofAttachmentId ?? null,
      walletProofAttachmentId: data.walletProofAttachmentId ?? null,
      cryptoProofAttachmentId: data.cryptoProofAttachmentId ?? null,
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

  // Fire-and-forget Telegram notification to the admin so support teams get
  // a real-time alert without blocking the user's API response.
  void (async () => {
    try {
      const [u] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
      if (u && created) {
        await notifyAdminOrderCreated(
          {
            id: created.id,
            orderCode: created.orderCode,
            type: created.type,
            status: created.status,
            amountLyd: created.amountLyd,
            amountUsdt: created.amountUsdt,
            rate: created.rate,
            paymentMethod: created.paymentMethod,
            bankName: created.bankName,
            bankAccountName: created.bankAccountName,
            bankAccountNumber: created.bankAccountNumber,
            bankIban: created.bankIban,
            bankPhone: created.bankPhone,
            cryptoTxHash: created.cryptoTxHash,
            notes: created.notes,
            proofAttachmentId: created.proofAttachmentId,
            walletProofAttachmentId: created.walletProofAttachmentId,
            cryptoProofAttachmentId: created.cryptoProofAttachmentId,
            bankProofAttachmentId: created.bankProofAttachmentId,
            createdAt: created.createdAt,
          },
          { id: u.id, name: u.name, phone: u.phone, email: u.email },
        );
      }
    } catch (err) {
      req.log.warn({ err }, "Failed to send admin order-created Telegram notification");
    }
  })();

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
