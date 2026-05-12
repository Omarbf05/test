export function fileToBase64(file: File): Promise<{ filename: string; mimeType: string; dataB64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const r = reader.result as string;
      const i = r.indexOf("base64,");
      const dataB64 = i >= 0 ? r.slice(i + "base64,".length) : r;
      resolve({ filename: file.name, mimeType: file.type || "application/octet-stream", dataB64 });
    };
    reader.readAsDataURL(file);
  });
}

export const STATUS_LABEL: Record<string, string> = {
  pending: "بانتظار المراجعة",
  processing: "قيد المعالجة",
  completed: "مكتمل",
  rejected: "مرفوض",
};

export const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary",
  processing: "default",
  completed: "outline",
  rejected: "destructive",
};

export const PAYMENT_LABEL: Record<string, string> = {
  bank_transfer: "تحويل بنكي",
  binance: "Binance Pay",
  cash: "نقداً",
  local_transfer: "تحويل محلي (سداد، موبي كاش)",
  edahab: "إدفع",
};

export function fmtLyd(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function fmtUsdt(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}
export function fmtDate(s: string): string {
  const d = new Date(s);
  return d.toLocaleString("ar-LY", { dateStyle: "short", timeStyle: "short" });
}
