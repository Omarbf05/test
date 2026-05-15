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
import { Loader2, ArrowUpFromLine, AlertTriangle, Copy, Upload, CheckCircle2 } from "lucide-react";
import { fileToBase64, fmtLyd, fmtUsdt } from "@/lib/orderHelpers";
import { useUploadFile } from "@workspace/api-client-react";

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
  const upload = useUploadFile();

  const [amountInput, setAmountInput] = useState("");
  const [amountUnit, setAmountUnit] = useState<"usdt" | "lyd">("usdt");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankIban, setBankIban] = useState("");
  const [bankPhone, setBankPhone] = useState("");
  const [cryptoTxHash, setCryptoTxHash] = useState("");
  const [cryptoProofId, setCryptoProofId] = useState<number | null>(null);
  const [cryptoProofName, setCryptoProofName] = useState<string>("");
  const [notes, setNotes] = useState("");

  const handleCryptoProof = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      toast({ title: "الملف أكبر من 6 ميجابايت", variant: "destructive" });
      return;
    }
    const payload = await fileToBase64(file);
    upload.mutate(
      { data: payload },
      {
        onSuccess: (r) => {
          setCryptoProofId(r.id);
          setCryptoProofName(r.filename);
          toast({ title: "تم رفع صورة التحويل" });
        },
        onError: () => toast({ title: "فشل رفع الملف", variant: "destructive" }),
      },
    );
  };

  const rate = price?.sellPrice ?? 0;
  // Server requires amountUsdt — derive the canonical pair from the user's
  // chosen input unit.
  const { amountUsdt, amountLyd } = useMemo(() => {
    const n = Number(amountInput);
    if (!n || n <= 0 || !rate) return { amountUsdt: 0, amountLyd: 0 };
    if (amountUnit === "lyd") {
      return { amountUsdt: +(n / rate).toFixed(6), amountLyd: n };
    }
    return { amountUsdt: n, amountLyd: +(n * rate).toFixed(2) };
  }, [amountInput, amountUnit, rate]);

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
    if (!amountUsdt || amountUsdt <= 0) {
      toast({ title: "أدخل قيمة الطلب", variant: "destructive" });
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
    if (!cryptoProofId) {
      toast({ title: "ارفع صورة تحويل USDT", variant: "destructive" });
      return;
    }
    create.mutate(
      {
        data: {
          type: "sell",
          amountUsdt,
          paymentMethod,
          bankName: bankName.trim(),
          bankAccountName: bankAccountName.trim(),
          bankAccountNumber: bankAccountNumber.trim(),
          bankIban: bankIban.trim() || undefined,
          bankPhone: bankPhone.trim() || undefined,
          cryptoTxHash: cryptoTxHash.trim() || undefined,
          cryptoProofAttachmentId: cryptoProofId,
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
              <div className="text-xs text-muted-foreground">
                {amountUnit === "usdt" ? "ستستلم تقريباً" : "ستُرسل تقريباً"}
              </div>
              <div className="font-mono tabular-nums font-semibold text-primary">
                {amountUnit === "usdt" ? (
                  <>
                    <bdi dir="ltr">{fmtLyd(amountLyd)}</bdi> LYD
                  </>
                ) : (
                  <>
                    <bdi dir="ltr">{fmtUsdt(amountUsdt)}</bdi> USDT
                  </>
                )}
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
              <div className="flex items-center justify-between mb-2">
                <Label htmlFor="usdt">
                  {amountUnit === "usdt" ? "كمية USDT" : "المبلغ المراد استلامه بالدينار"}
                </Label>
                <div className="inline-flex rounded-md border border-border overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setAmountUnit("usdt")}
                    className={`px-3 py-1 transition-colors ${
                      amountUnit === "usdt"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    USDT
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmountUnit("lyd")}
                    className={`px-3 py-1 transition-colors border-r border-border ${
                      amountUnit === "lyd"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    دينار
                  </button>
                </div>
              </div>
              <div className="relative">
                <Input
                  id="usdt"
                  dir="ltr"
                  type="number"
                  inputMode="decimal"
                  step={amountUnit === "usdt" ? "0.000001" : "0.01"}
                  min={0}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder={amountUnit === "usdt" ? "100" : "500"}
                  className="font-mono pr-14"
                  required
                />
                <span className="absolute inset-y-0 right-3 flex items-center text-xs font-mono text-muted-foreground pointer-events-none">
                  {amountUnit === "usdt" ? "USDT" : "LYD"}
                </span>
              </div>
              {amountUnit === "lyd" && amountUsdt > 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  يعادل <bdi dir="ltr">{fmtUsdt(amountUsdt)}</bdi> USDT تُرسل إلى عنوان TRC20.
                </p>
              )}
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

            <div className="border border-border rounded-lg p-4 space-y-3 bg-primary/5">
              <div className="font-semibold text-sm flex items-center gap-2">
                <Upload className="w-4 h-4 text-primary" />
                إثبات تحويل USDT
              </div>
              <p className="text-xs text-muted-foreground">
                ارفع لقطة شاشة من محفظتك تُظهر عملية إرسال USDT إلى عنوان TRC20
                أعلاه. هذا الإثبات إلزامي ليتمكن الإدارة من التأكد قبل تحويل
                الدينار إليك.
              </p>
              <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary hover:bg-primary/5 transition-colors bg-background">
                {upload.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : cryptoProofId ? (
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span className="text-sm truncate max-w-[260px]">
                  {cryptoProofId
                    ? `تم: ${cryptoProofName}`
                    : "اضغط لرفع صورة التحويل"}
                </span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => void handleCryptoProof(e.target.files?.[0])}
                />
              </label>
              <p className="text-xs text-muted-foreground">حتى 6 ميجابايت — صور أو PDF.</p>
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
