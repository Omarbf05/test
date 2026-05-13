import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import {
  useGetMarketPrice,
  useGetPublicSettings,
  useCreateOrder,
  useListPublicPaymentMethods,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowUpFromLine, AlertTriangle, Copy } from "lucide-react";
import { fmtLyd } from "@/lib/orderHelpers";

export default function SellOrder() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const { data: price } = useGetMarketPrice({
    query: { refetchInterval: 5000, queryKey: ["/api/market/price"] as const },
  });
  const { data: pub } = useGetPublicSettings({
    query: { queryKey: ["/api/market/public-settings"] as const },
  });
  const { data: methods } = useListPublicPaymentMethods(
    { type: "sell" },
    { query: { queryKey: ["/api/market/payment-methods", "sell"] as const } },
  );
  const create = useCreateOrder();

  const [amountUsdt, setAmountUsdt] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankIban, setBankIban] = useState("");
  const [bankPhone, setBankPhone] = useState("");
  const [cryptoTxHash, setCryptoTxHash] = useState("");
  const [notes, setNotes] = useState("");

  const rate = price?.sellPrice ?? 0;
  const lydPreview = useMemo(() => {
    const n = Number(amountUsdt);
    if (!n || !rate) return 0;
    return n * rate;
  }, [amountUsdt, rate]);

  const copyAddress = async () => {
    if (!pub?.usdtDepositAddress) return;
    await navigator.clipboard.writeText(pub.usdtDepositAddress);
    toast({ title: "تم نسخ العنوان" });
  };

  if (pub && !pub.sellEnabled) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>بيع USDT متوقّف مؤقّتاً.</AlertDescription>
      </Alert>
    );
  }
  if (pub && pub.sellEnabled && !pub.usdtDepositAddress) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          عنوان استلام USDT غير مُعرّف بعد. تواصل مع الدعم.
        </AlertDescription>
      </Alert>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amountUsdt);
    if (!n || n <= 0) {
      toast({ title: "أدخل كمية USDT", variant: "destructive" });
      return;
    }
    if (!paymentMethod) {
      toast({ title: "اختر طريقة استلام الدينار", variant: "destructive" });
      return;
    }
    if (!bankName.trim() || !bankAccountName.trim() || !bankAccountNumber.trim()) {
      toast({ title: "أكمل بيانات الحساب البنكي", variant: "destructive" });
      return;
    }
    create.mutate(
      {
        data: {
          type: "sell",
          amountUsdt: n,
          paymentMethod,
          bankName: bankName.trim(),
          bankAccountName: bankAccountName.trim(),
          bankAccountNumber: bankAccountNumber.trim(),
          bankIban: bankIban.trim() || undefined,
          bankPhone: bankPhone.trim() || undefined,
          cryptoTxHash: cryptoTxHash.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      },
      {
        onSuccess: (o) => {
          toast({
            title: "تم استلام طلبك",
            description: `رقم الطلب ${o.orderCode}.`,
          });
          qc.invalidateQueries({ queryKey: ["/api/orders"] as const });
          setLocation("/orders");
        },
        onError: (err: unknown) => {
          const msg =
            (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
            "تعذّر إنشاء الطلب";
          toast({ title: "خطأ", description: msg, variant: "destructive" });
        },
      },
    );
  };

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowUpFromLine className="w-5 h-5" />
            طلب بيع USDT
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted rounded-lg p-3">
              <div className="text-xs text-muted-foreground">السعر الحالي</div>
              <div className="font-mono tabular-nums font-semibold">
                <bdi dir="ltr">{rate ? rate.toFixed(4) : "—"}</bdi> LYD/USDT
              </div>
            </div>
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
              <div className="text-xs text-muted-foreground">ستستلم تقريباً</div>
              <div className="font-mono tabular-nums font-semibold text-primary">
                <bdi dir="ltr">{fmtLyd(lydPreview)}</bdi> LYD
              </div>
            </div>
          </div>

          <Alert>
            <AlertDescription className="space-y-2 text-sm">
              <div className="font-semibold">أرسل USDT إلى عنوان TRC20 التالي:</div>
              <div className="flex items-center gap-2 bg-muted p-2 rounded font-mono text-xs break-all">
                <bdi dir="ltr" className="flex-1">
                  {pub?.usdtDepositAddress}
                </bdi>
                <Button type="button" size="icon" variant="ghost" onClick={copyAddress}>
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                ⚠️ تأكد من إرسالك على شبكة TRC20 فقط. أي شبكة أخرى ستفقد المبلغ.
              </p>
            </AlertDescription>
          </Alert>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="usdt">كمية USDT</Label>
              <Input
                id="usdt"
                dir="ltr"
                type="number"
                step="0.01"
                value={amountUsdt}
                onChange={(e) => setAmountUsdt(e.target.value)}
                placeholder="100"
                className="font-mono mt-2"
                required
              />
            </div>

            <div>
              <Label>طريقة استلام الدينار</Label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                {(methods ?? []).map((m) => (
                  <Button
                    key={m.code}
                    type="button"
                    variant={paymentMethod === m.code ? "default" : "outline"}
                    onClick={() => setPaymentMethod(m.code)}
                  >
                    {m.label}
                  </Button>
                ))}
                {methods && methods.length === 0 && (
                  <p className="text-xs text-muted-foreground sm:col-span-3">
                    لا توجد طرق استلام مفعّلة حالياً.
                  </p>
                )}
              </div>
            </div>

            <div className="border border-border rounded-lg p-4 space-y-3">
              <div className="font-semibold text-sm">بيانات استلام الدينار</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="bn">اسم المصرف / المحفظة</Label>
                  <Input
                    id="bn"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="مصرف الجمهورية"
                    className="mt-2"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="ban">اسم صاحب الحساب</Label>
                  <Input
                    id="ban"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    className="mt-2"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="acc">رقم الحساب</Label>
                  <Input
                    id="acc"
                    dir="ltr"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="mt-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="iban">IBAN (اختياري)</Label>
                  <Input
                    id="iban"
                    dir="ltr"
                    value={bankIban}
                    onChange={(e) => setBankIban(e.target.value)}
                    placeholder="LY##..."
                    className="mt-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="phn">رقم هاتف للتأكيد (اختياري)</Label>
                  <Input
                    id="phn"
                    dir="ltr"
                    value={bankPhone}
                    onChange={(e) => setBankPhone(e.target.value)}
                    className="mt-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="hash">رقم العملية TX Hash (اختياري)</Label>
                  <Input
                    id="hash"
                    dir="ltr"
                    value={cryptoTxHash}
                    onChange={(e) => setCryptoTxHash(e.target.value)}
                    className="mt-2 font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            <div>
              <Label htmlFor="nt">ملاحظات (اختياري)</Label>
              <Textarea
                id="nt"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-2"
                rows={2}
              />
            </div>

            <Button type="submit" className="w-full" disabled={create.isPending}>
              {create.isPending && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
              إرسال الطلب
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
