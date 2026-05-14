import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import {
  useGetMarketPrice,
  useGetPublicSettings,
  useCreateOrder,
  useUploadFile,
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
import { Loader2, Upload, CheckCircle2, ArrowDownToLine, AlertTriangle, Copy } from "lucide-react";
import { fileToBase64, fmtUsdt, fmtLyd } from "@/lib/orderHelpers";

export default function BuyOrder() {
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
    { type: "buy" },
    { query: { queryKey: ["/api/market/payment-methods", "buy"] as const } },
  );
  const upload = useUploadFile();
  const create = useCreateOrder();

  const [amountInput, setAmountInput] = useState<string>("");
  const [amountUnit, setAmountUnit] = useState<"lyd" | "usdt">("lyd");
  const [paymentMethod, setPaymentMethod] = useState<string>("");
  const [proofId, setProofId] = useState<number | null>(null);
  const [proofName, setProofName] = useState<string>("");
  const [walletProofId, setWalletProofId] = useState<number | null>(null);
  const [walletProofName, setWalletProofName] = useState<string>("");
  const [notes, setNotes] = useState("");

  const selectedMethod = useMemo(
    () => methods?.find((m) => m.code === paymentMethod) ?? null,
    [methods, paymentMethod],
  );

  // Effective per-USDT rate mirrors the server rule based on the selected
  // method's priceMode (so any admin-configured "bank transfer"–style method
  // shows the correct quote, not just the legacy code).
  const rate = useMemo(() => {
    if (!price) return 0;
    if (selectedMethod?.priceMode === "bank_transfer" && pub) {
      return +(price.sellPrice + (pub.bankTransferBuyMarkup ?? 0)).toFixed(4);
    }
    return price.buyPrice;
  }, [price, pub, selectedMethod]);

  const copy = async (text: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    toast({ title: "تم النسخ" });
  };
  // Convert whatever the user typed (in their chosen unit) into the canonical
  // pair (amountLyd is what the server requires for buy orders).
  const { amountLyd, amountUsdt } = useMemo(() => {
    const n = Number(amountInput);
    if (!n || n <= 0 || !rate) return { amountLyd: 0, amountUsdt: 0 };
    if (amountUnit === "usdt") {
      return { amountLyd: +(n * rate).toFixed(2), amountUsdt: n };
    }
    return { amountLyd: n, amountUsdt: +(n / rate).toFixed(6) };
  }, [amountInput, amountUnit, rate]);

  if (pub && !pub.buyEnabled) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>شراء USDT متوقّف مؤقّتاً. يُرجى المحاولة لاحقاً.</AlertDescription>
      </Alert>
    );
  }

  // Single helper drives both uploads — `slot` decides where the resulting
  // attachment id is stored so we can keep the two screenshots independent.
  const handleFile = async (
    file: File | undefined,
    slot: "receipt" | "wallet",
  ) => {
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
          if (slot === "receipt") {
            setProofId(r.id);
            setProofName(r.filename);
            toast({ title: "تم رفع إيصال الحوالة" });
          } else {
            setWalletProofId(r.id);
            setWalletProofName(r.filename);
            toast({ title: "تم رفع صورة المحفظة" });
          }
        },
        onError: () => toast({ title: "فشل رفع الملف", variant: "destructive" }),
      },
    );
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amountLyd || amountLyd <= 0) {
      toast({ title: "أدخل قيمة الطلب", variant: "destructive" });
      return;
    }
    if (pub && (amountLyd < pub.minOrderLyd || amountLyd > pub.maxOrderLyd)) {
      toast({
        title: "القيمة خارج الحدود المسموحة",
        description: `الحد الأدنى ${pub.minOrderLyd} د.ل والحد الأعلى ${pub.maxOrderLyd} د.ل`,
        variant: "destructive",
      });
      return;
    }
    if (!paymentMethod) {
      toast({ title: "اختر وسيلة الدفع", variant: "destructive" });
      return;
    }
    if (!proofId) {
      toast({ title: "ارفع صورة إيصال الحوالة البنكية", variant: "destructive" });
      return;
    }
    if (!walletProofId) {
      toast({ title: "ارفع صورة عنوان محفظتك (TRC20)", variant: "destructive" });
      return;
    }
    create.mutate(
      {
        data: {
          type: "buy",
          amountLyd,
          paymentMethod,
          proofAttachmentId: proofId,
          walletProofAttachmentId: walletProofId,
          notes: notes.trim() || undefined,
        },
      },
      {
        onSuccess: (o) => {
          toast({
            title: "تم استلام طلبك",
            description: `رقم الطلب ${o.orderCode}. سيتم مراجعته قريباً.`,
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
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-primary">
            <ArrowDownToLine className="w-5 h-5" />
            طلب شراء USDT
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
                {amountUnit === "lyd" ? "ستستلم تقريباً" : "ستدفع تقريباً"}
              </div>
              <div className="font-mono tabular-nums font-semibold text-primary">
                {amountUnit === "lyd" ? (
                  <>
                    <bdi dir="ltr">{fmtUsdt(amountUsdt)}</bdi> USDT
                  </>
                ) : (
                  <>
                    <bdi dir="ltr">{fmtLyd(amountLyd)}</bdi> LYD
                  </>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label htmlFor="amt">
                  {amountUnit === "lyd" ? "المبلغ بالدينار الليبي" : "كمية USDT المطلوبة"}
                </Label>
                <div className="inline-flex rounded-md border border-border overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setAmountUnit("lyd")}
                    className={`px-3 py-1 transition-colors ${
                      amountUnit === "lyd"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    دينار
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmountUnit("usdt")}
                    className={`px-3 py-1 transition-colors border-r border-border ${
                      amountUnit === "usdt"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    USDT
                  </button>
                </div>
              </div>
              <div className="relative">
                <Input
                  id="amt"
                  dir="ltr"
                  type="number"
                  inputMode="decimal"
                  step={amountUnit === "lyd" ? "0.01" : "0.000001"}
                  min={0}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder={amountUnit === "lyd" ? "500" : "100"}
                  className="font-mono pr-14"
                  required
                />
                <span className="absolute inset-y-0 right-3 flex items-center text-xs font-mono text-muted-foreground pointer-events-none">
                  {amountUnit === "lyd" ? "LYD" : "USDT"}
                </span>
              </div>
              {pub && (
                <p className="text-xs text-muted-foreground mt-1">
                  الحد الأدنى {pub.minOrderLyd} د.ل · الحد الأعلى {pub.maxOrderLyd} د.ل
                  {amountUnit === "usdt" && amountLyd > 0 && (
                    <>
                      {" "}
                      · يعادل <bdi dir="ltr">{fmtLyd(amountLyd)}</bdi> د.ل
                    </>
                  )}
                </p>
              )}
            </div>

            <div>
              <Label>وسيلة الدفع</Label>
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
                    لا توجد طرق دفع مفعّلة حالياً.
                  </p>
                )}
              </div>
            </div>

            {selectedMethod && (
              <Alert>
                <AlertDescription className="text-sm space-y-2">
                  <div className="font-semibold">بيانات الدفع — {selectedMethod.label}</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {selectedMethod.accountName && (
                      <DetailRow label="اسم الحساب" value={selectedMethod.accountName} />
                    )}
                    {selectedMethod.accountNumber && (
                      <DetailRow
                        label="رقم الحساب"
                        value={selectedMethod.accountNumber}
                        ltr
                        onCopy={() => copy(selectedMethod.accountNumber)}
                      />
                    )}
                    {selectedMethod.iban && (
                      <DetailRow
                        label="IBAN"
                        value={selectedMethod.iban}
                        ltr
                        onCopy={() => copy(selectedMethod.iban)}
                      />
                    )}
                    {selectedMethod.phone && (
                      <DetailRow
                        label="الهاتف"
                        value={selectedMethod.phone}
                        ltr
                        onCopy={() => copy(selectedMethod.phone)}
                      />
                    )}
                    {selectedMethod.address && (
                      <DetailRow label="العنوان" value={selectedMethod.address} />
                    )}
                  </div>
                  {selectedMethod.instructions && (
                    <p className="whitespace-pre-wrap text-muted-foreground text-xs pt-1 border-t border-border/50">
                      {selectedMethod.instructions}
                    </p>
                  )}
                </AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <UploadField
                label="صورة إيصال الحوالة البنكية"
                hint="إثبات أنك دفعت المبلغ بالدينار."
                uploaded={proofId !== null}
                fileName={proofName}
                loading={upload.isPending}
                onSelect={(f) => void handleFile(f, "receipt")}
              />
              <UploadField
                label="صورة عنوان محفظتك (TRC20)"
                hint="لقطة من محفظتك لعنوان USDT الذي سنرسل إليه."
                uploaded={walletProofId !== null}
                fileName={walletProofName}
                loading={upload.isPending}
                onSelect={(f) => void handleFile(f, "wallet")}
              />
            </div>
            <p className="text-xs text-muted-foreground -mt-2">
              كل ملف حتى 6 ميجابايت — صور أو PDF.
            </p>

            <div>
              <Label htmlFor="notes">ملاحظات (اختياري)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي معلومات إضافية..."
                className="mt-2"
                rows={2}
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={create.isPending || upload.isPending}
            >
              {create.isPending && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
              إرسال الطلب
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function UploadField({
  label,
  hint,
  uploaded,
  fileName,
  loading,
  onSelect,
}: {
  label: string;
  hint?: string;
  uploaded: boolean;
  fileName: string;
  loading: boolean;
  onSelect: (file: File | undefined) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <label className="mt-2 flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary hover:bg-primary/5 transition-colors">
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : uploaded ? (
          <CheckCircle2 className="w-4 h-4 text-primary" />
        ) : (
          <Upload className="w-4 h-4" />
        )}
        <span className="text-sm truncate max-w-[180px]">
          {uploaded ? `تم: ${fileName}` : "اضغط للرفع"}
        </span>
        <input
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => onSelect(e.target.files?.[0])}
        />
      </label>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

function DetailRow({
  label,
  value,
  ltr,
  onCopy,
}: {
  label: string;
  value: string;
  ltr?: boolean;
  onCopy?: () => void;
}) {
  return (
    <div className="flex items-center gap-2 bg-muted/60 rounded px-2 py-1">
      <span className="text-xs text-muted-foreground w-20 shrink-0">{label}</span>
      <span
        className={`flex-1 text-sm font-mono ${ltr ? "" : ""}`}
        {...(ltr ? { dir: "ltr" } : {})}
      >
        {ltr ? <bdi dir="ltr">{value}</bdi> : value}
      </span>
      {onCopy && (
        <Button type="button" size="icon" variant="ghost" onClick={onCopy} className="h-7 w-7">
          <Copy className="w-3.5 h-3.5" />
        </Button>
      )}
    </div>
  );
}
