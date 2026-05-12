import { useState } from "react";
import { useListMyOrders } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Receipt, ArrowDownToLine, ArrowUpFromLine, ExternalLink } from "lucide-react";
import {
  STATUS_LABEL,
  STATUS_VARIANT,
  PAYMENT_LABEL,
  fmtLyd,
  fmtUsdt,
  fmtDate,
} from "@/lib/orderHelpers";
import type { Order } from "@workspace/api-client-react";

export default function MyOrders() {
  const { data, isLoading } = useListMyOrders({
    query: { queryKey: ["/api/orders"] as const, refetchInterval: 15000 },
  });
  const [open, setOpen] = useState<Order | null>(null);

  return (
    <div className="space-y-4 max-w-5xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            طلباتي
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-48" />
          ) : !data || data.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              لا توجد طلبات. ابدأ من صفحة الشراء أو البيع.
            </p>
          ) : (
            <div className="space-y-2">
              {data.map((o) => (
                <button
                  key={o.id}
                  onClick={() => setOpen(o)}
                  className="w-full flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border border-border hover:bg-muted transition-colors text-start gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={
                        o.type === "buy"
                          ? "w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center"
                          : "w-9 h-9 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center"
                      }
                    >
                      {o.type === "buy" ? (
                        <ArrowDownToLine className="w-4 h-4" />
                      ) : (
                        <ArrowUpFromLine className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {o.orderCode}
                      </div>
                      <div className="text-sm font-semibold">
                        {o.type === "buy" ? "شراء" : "بيع"}{" "}
                        <bdi dir="ltr">{fmtUsdt(o.amountUsdt)}</bdi> USDT ·{" "}
                        <bdi dir="ltr">{fmtLyd(o.amountLyd)}</bdi> LYD
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {fmtDate(o.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={STATUS_VARIANT[o.status] ?? "default"}>
                      {STATUS_LABEL[o.status] ?? o.status}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!open} onOpenChange={() => setOpen(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span className="font-mono">{open.orderCode}</span>
                  <Badge variant={STATUS_VARIANT[open.status] ?? "default"}>
                    {STATUS_LABEL[open.status] ?? open.status}
                  </Badge>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <Row k="النوع" v={open.type === "buy" ? "شراء USDT" : "بيع USDT"} />
                <Row k="السعر" v={`${open.rate.toFixed(4)} LYD/USDT`} />
                <Row k="الكمية USDT" v={fmtUsdt(open.amountUsdt)} />
                <Row k="المبلغ LYD" v={fmtLyd(open.amountLyd)} />
                <Row k="وسيلة الدفع" v={PAYMENT_LABEL[open.paymentMethod] ?? open.paymentMethod} />
                {open.bankName && <Row k="المصرف" v={open.bankName} />}
                {open.bankAccountName && <Row k="صاحب الحساب" v={open.bankAccountName} />}
                {open.bankAccountNumber && (
                  <Row k="رقم الحساب" v={open.bankAccountNumber} mono />
                )}
                {open.bankIban && <Row k="IBAN" v={open.bankIban} mono />}
                {open.cryptoTxHash && <Row k="TX Hash" v={open.cryptoTxHash} mono />}
                {open.notes && <Row k="ملاحظات" v={open.notes} />}
                {open.rejectionReason && (
                  <div className="p-3 rounded bg-destructive/10 text-destructive text-sm">
                    <div className="font-semibold">سبب الرفض</div>
                    <div>{open.rejectionReason}</div>
                  </div>
                )}
                <Row k="تاريخ الإنشاء" v={fmtDate(open.createdAt)} />
                {open.proofUrl && (
                  <a
                    href={open.proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-primary hover:underline"
                  >
                    <ExternalLink className="w-4 h-4" />
                    عرض إثبات الدفع
                  </a>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex justify-between items-start gap-3 border-b border-border pb-2">
      <span className="text-muted-foreground">{k}</span>
      <span className={mono ? "font-mono text-xs break-all text-end" : "text-end"} dir={mono ? "ltr" : undefined}>
        {v}
      </span>
    </div>
  );
}
