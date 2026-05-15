import { useState } from "react";
import {
  useListAdminOrders,
  useUpdateOrderStatus,
  getListAdminOrdersQueryKey,
} from "@workspace/api-client-react";
import type { AdminOrder } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowRightLeft,
  ArrowDownToLine,
  ArrowUpFromLine,
  ExternalLink,
  CheckCircle2,
  XCircle,
  PlayCircle,
  Loader2,
} from "lucide-react";
import {
  STATUS_LABEL,
  STATUS_VARIANT,
  PAYMENT_LABEL,
  fmtLyd,
  fmtUsdt,
  fmtDate,
} from "@/lib/orderHelpers";

const STATUS_FILTERS = [
  { v: "", label: "الكل" },
  { v: "pending", label: "بانتظار المراجعة" },
  { v: "processing", label: "قيد المعالجة" },
  { v: "completed", label: "مكتمل" },
  { v: "rejected", label: "مرفوض" },
];
const TYPE_FILTERS = [
  { v: "", label: "الكل" },
  { v: "buy", label: "شراء" },
  { v: "sell", label: "بيع" },
];

export default function AdminOrders() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<AdminOrder | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const params: Record<string, string> = {};
  if (statusFilter) params.status = statusFilter;
  if (typeFilter) params.type = typeFilter;
  if (q) params.q = q;
  const { data, isLoading } = useListAdminOrders(params, {
    query: {
      queryKey: ["/api/admin/orders", params] as const,
      refetchInterval: 10000,
    },
  });
  const update = useUpdateOrderStatus();

  const refresh = () => {
    qc.invalidateQueries({ queryKey: getListAdminOrdersQueryKey() });
    qc.invalidateQueries({ queryKey: ["/api/admin/stats"] as const });
  };

  const act = (status: "processing" | "completed" | "rejected") => {
    if (!open) return;
    if (status === "rejected" && !rejectReason.trim()) {
      toast({ title: "أضف سبب الرفض", variant: "destructive" });
      return;
    }
    update.mutate(
      {
        id: open.id,
        data: { status, ...(status === "rejected" ? { rejectionReason: rejectReason.trim() } : {}) },
      },
      {
        onSuccess: (o) => {
          toast({ title: `تم: ${STATUS_LABEL[status]}` });
          refresh();
          setOpen(o);
          setRejectReason("");
        },
        onError: () => toast({ title: "فشل تحديث الطلب", variant: "destructive" }),
      },
    );
  };

  return (
    <div className="space-y-4 max-w-7xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-destructive" />
            إدارة الطلبات
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="space-y-1">
              <Label className="text-xs">الحالة</Label>
              <div className="flex gap-1 flex-wrap">
                {STATUS_FILTERS.map((f) => (
                  <Button
                    key={f.v}
                    size="sm"
                    variant={statusFilter === f.v ? "default" : "outline"}
                    onClick={() => setStatusFilter(f.v)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">النوع</Label>
              <div className="flex gap-1">
                {TYPE_FILTERS.map((f) => (
                  <Button
                    key={f.v}
                    size="sm"
                    variant={typeFilter === f.v ? "default" : "outline"}
                    onClick={() => setTypeFilter(f.v)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex-1 min-w-[200px] space-y-1">
              <Label htmlFor="q" className="text-xs">
                بحث (رقم طلب، اسم، هاتف)
              </Label>
              <Input
                id="q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="DX-..."
                className="font-mono text-sm"
              />
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="h-48" />
          ) : !data || data.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              لا توجد طلبات بهذه الفلاتر.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-start text-xs text-muted-foreground border-b border-border">
                    <th className="text-start py-2 px-2">الرقم</th>
                    <th className="text-start py-2 px-2">المستخدم</th>
                    <th className="text-start py-2 px-2">النوع</th>
                    <th className="text-start py-2 px-2">USDT</th>
                    <th className="text-start py-2 px-2">LYD</th>
                    <th className="text-start py-2 px-2">الدفع</th>
                    <th className="text-start py-2 px-2">الحالة</th>
                    <th className="text-start py-2 px-2">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => setOpen(o)}
                      className="border-b border-border hover:bg-muted cursor-pointer"
                    >
                      <td className="py-2 px-2 font-mono text-xs">{o.orderCode}</td>
                      <td className="py-2 px-2">
                        <div className="font-semibold">{o.userName}</div>
                        <div className="text-xs text-muted-foreground" dir="ltr">
                          {o.userPhone}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        {o.type === "buy" ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <ArrowDownToLine className="w-3 h-3" /> شراء
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <ArrowUpFromLine className="w-3 h-3" /> بيع
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 font-mono">
                        <bdi dir="ltr">{fmtUsdt(o.amountUsdt)}</bdi>
                      </td>
                      <td className="py-2 px-2 font-mono">
                        <bdi dir="ltr">{fmtLyd(o.amountLyd)}</bdi>
                      </td>
                      <td className="py-2 px-2 text-xs">
                        {PAYMENT_LABEL[o.paymentMethod] ?? o.paymentMethod}
                      </td>
                      <td className="py-2 px-2">
                        <Badge variant={STATUS_VARIANT[o.status] ?? "default"}>
                          {STATUS_LABEL[o.status] ?? o.status}
                        </Badge>
                      </td>
                      <td className="py-2 px-2 text-xs text-muted-foreground">
                        {fmtDate(o.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!open}
        onOpenChange={(v) => {
          if (!v) {
            setOpen(null);
            setRejectReason("");
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono">{open.orderCode}</span>
                  <Badge variant={STATUS_VARIANT[open.status] ?? "default"}>
                    {STATUS_LABEL[open.status] ?? open.status}
                  </Badge>
                  <span className="text-sm font-normal text-muted-foreground">
                    {open.type === "buy" ? "شراء USDT" : "بيع USDT"}
                  </span>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3 p-3 bg-muted rounded-lg">
                  <div>
                    <div className="text-xs text-muted-foreground">المستخدم</div>
                    <div className="font-semibold">{open.userName}</div>
                    <div className="text-xs font-mono" dir="ltr">
                      {open.userPhone}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-xs text-muted-foreground">السعر المُثبّت</div>
                    <div className="font-mono font-semibold">
                      <bdi dir="ltr">{open.rate.toFixed(4)}</bdi> LYD/USDT
                    </div>
                  </div>
                </div>

                <Row k="كمية USDT" v={fmtUsdt(open.amountUsdt)} mono />
                <Row k="مبلغ LYD" v={fmtLyd(open.amountLyd)} mono />
                <Row
                  k="وسيلة الدفع"
                  v={PAYMENT_LABEL[open.paymentMethod] ?? open.paymentMethod}
                />
                {open.bankName && <Row k="المصرف" v={open.bankName} />}
                {open.bankAccountName && <Row k="صاحب الحساب" v={open.bankAccountName} />}
                {open.bankAccountNumber && (
                  <Row k="رقم الحساب" v={open.bankAccountNumber} mono />
                )}
                {open.bankIban && <Row k="IBAN" v={open.bankIban} mono />}
                {open.bankPhone && <Row k="هاتف الحساب" v={open.bankPhone} mono />}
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
                  <ProofLink
                    href={open.proofUrl}
                    title="إيصال الحوالة البنكية"
                  />
                )}
                {open.walletProofUrl && (
                  <ProofLink
                    href={open.walletProofUrl}
                    title="عنوان محفظة العميل (TRC20)"
                  />
                )}
                {open.cryptoProofUrl && (
                  <ProofLink
                    href={open.cryptoProofUrl}
                    title="إثبات تحويل USDT من العميل"
                  />
                )}

                {open.status !== "completed" && open.status !== "rejected" && (
                  <div className="border border-border rounded-lg p-3 space-y-2">
                    <Label htmlFor="rr" className="text-xs">
                      سبب الرفض (مطلوب فقط عند الرفض)
                    </Label>
                    <Textarea
                      id="rr"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      rows={2}
                    />
                  </div>
                )}
              </div>

              <DialogFooter className="gap-2 sm:gap-2 flex-wrap">
                {open.status === "pending" && (
                  <Button
                    variant="secondary"
                    disabled={update.isPending}
                    onClick={() => act("processing")}
                  >
                    <PlayCircle className="w-4 h-4 ml-2" />
                    قيد المعالجة
                  </Button>
                )}
                {(open.status === "pending" || open.status === "processing") && (
                  <>
                    <Button
                      variant="destructive"
                      disabled={update.isPending}
                      onClick={() => act("rejected")}
                    >
                      {update.isPending ? (
                        <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                      ) : (
                        <XCircle className="w-4 h-4 ml-2" />
                      )}
                      رفض
                    </Button>
                    <Button disabled={update.isPending} onClick={() => act("completed")}>
                      {update.isPending ? (
                        <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 ml-2" />
                      )}
                      إكمال
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProofLink({ href, title }: { href: string; title: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="block p-3 rounded border border-border hover:bg-muted"
    >
      <div className="flex items-center gap-2 text-primary text-sm font-semibold mb-2">
        <ExternalLink className="w-4 h-4" />
        {title}
      </div>
      <img
        src={href}
        alt={title}
        className="max-h-64 rounded mx-auto"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none";
        }}
      />
    </a>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex justify-between items-start gap-3 border-b border-border pb-2">
      <span className="text-muted-foreground">{k}</span>
      <span
        className={mono ? "font-mono text-xs break-all text-end" : "text-end"}
        dir={mono ? "ltr" : undefined}
      >
        {v}
      </span>
    </div>
  );
}
