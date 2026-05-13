import { db, paymentMethodsTable } from "@workspace/db";
import { getOrCreateSettings } from "./priceEngine";
import { ensureAdminUser } from "./auth";

// First-boot defaults so an upgraded deployment is never left without any
// usable payment methods. We only insert when the table is empty — once an
// admin starts curating methods we never overwrite their data.
async function ensureDefaultPaymentMethods(): Promise<void> {
  const [first] = await db.select({ id: paymentMethodsTable.id }).from(paymentMethodsTable).limit(1);
  if (first) return;
  await db.insert(paymentMethodsTable).values([
    {
      code: "bank_transfer",
      label: "تحويل بنكي",
      kind: "both",
      priceMode: "bank_transfer",
      sortOrder: 10,
      instructions: "حوّل المبلغ على الحساب أعلاه ثم ارفق صورة الإيصال.",
    },
    {
      code: "binance_pay",
      label: "Binance Pay",
      kind: "both",
      priceMode: "regular",
      sortOrder: 20,
      instructions: "أرسل المبلغ على Binance ID أعلاه.",
    },
  ]);
}

export async function seedIfEmpty(): Promise<void> {
  await getOrCreateSettings();
  await ensureAdminUser();
  await ensureDefaultPaymentMethods();
}
