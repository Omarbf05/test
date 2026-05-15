import { db, ordersTable, attachmentsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export function generateOrderCode(): string {
  const ts = Date.now().toString(36).toUpperCase().slice(-6);
  const rnd = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `DX-${ts}${rnd}`;
}

export function attachmentUrl(id: number | null | undefined): string | null {
  return id ? `/api/uploads/${id}` : null;
}

export function serializeOrder(o: typeof ordersTable.$inferSelect) {
  return {
    id: o.id,
    orderCode: o.orderCode,
    type: o.type,
    status: o.status,
    amountLyd: Number(o.amountLyd),
    amountUsdt: Number(o.amountUsdt),
    rate: Number(o.rate),
    paymentMethod: o.paymentMethod,
    proofUrl: attachmentUrl(o.proofAttachmentId),
    walletProofUrl: attachmentUrl(o.walletProofAttachmentId),
    cryptoProofUrl: attachmentUrl(o.cryptoProofAttachmentId),
    bankName: o.bankName,
    bankAccountName: o.bankAccountName,
    bankAccountNumber: o.bankAccountNumber,
    bankIban: o.bankIban,
    bankPhone: o.bankPhone,
    bankProofUrl: attachmentUrl(o.bankProofAttachmentId),
    cryptoTxHash: o.cryptoTxHash,
    notes: o.notes,
    rejectionReason: o.rejectionReason,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
}

export async function findAttachment(id: number) {
  const [a] = await db.select().from(attachmentsTable).where(eq(attachmentsTable.id, id));
  return a ?? null;
}
