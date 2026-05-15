const arabicDigits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"] as const;

export function toArabicDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => arabicDigits[Number(d)]);
}

export function formatLyd(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatUsdt(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("ar-LY", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

export function statusLabel(s: string): string {
  switch (s) {
    case "pending":
      return "قيد المراجعة";
    case "processing":
      return "قيد التنفيذ";
    case "completed":
      return "مكتمل";
    case "rejected":
      return "مرفوض";
    default:
      return s;
  }
}

export function statusColor(
  s: string,
  c: { warning: string; primary: string; success: string; destructive: string; mutedForeground: string },
): string {
  switch (s) {
    case "pending":
      return c.warning;
    case "processing":
      return c.primary;
    case "completed":
      return c.success;
    case "rejected":
      return c.destructive;
    default:
      return c.mutedForeground;
  }
}
