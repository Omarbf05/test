import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import {
  useGetMarketPrice,
  useGetPublicSettings,
  useCreateOrder,
  useUploadFile,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Upload, CheckCircle2, ArrowDownToLine, AlertTriangle } from "lucide-react";
import { fileToBase64, PAYMENT_LABEL, fmtUsdt } from "@/lib/orderHelpers";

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
  const upload = useUploadFile();
  const create = useCreateOrder();

  const [amountLyd, setAmountLyd] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("");
  const [proofId, setProofId] = useState<number | null>(null);
  const [proofName, setProofName] = useState<string>("");
  const [notes, setNotes] = useState("");

  // Effective per-USDT rate depends on the selected payment method:
  //   bank_transfer → sellPrice + bankTransferBuyMarkup
  //   anything else → buyPrice (with the configured % margin)
  const rate = useMemo(() => {
    if (!price) return 0;
    if (paymentMethod === "bank_transfer" && pub) {
      return +(price.sellPrice + (pub.bankTransferBuyMarkup ?? 0)).toFixed(4);
    }
    return price.buyPrice;
  }, [price, pub, paymentMethod]);
  const usdtPreview = useMemo(() => {
    const n = Number(amountLyd);
    if (!n || !rate) return 0;
    return n / rate;
  }, [amountLyd, rate]);

  if (pub && !pub.buyEnabled) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>شراء USDT متوقّف مؤقّتاً. يُرجى المحاولة لاحقاً.</AlertDescription>
      </Alert>
    );
  }

  const handleFile = async (file: File | undefined) => {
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
          setProofId(r.id);
          setProofName(r.filename);
          toast({ title: "تم رفع إثبات الدفع" });
        },
        onError: () => toast({ title: "فشل رفع الملف", variant: "destructive" }),
      },
    );
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amountLyd);
    if (!n || n <= 0) {
      toast({ title: "أدخل المبلغ بالدينار", variant: "destructive" });
      return;
    }
    if (!paymentMethod) {
      toast({ title: "اختر وسيلة الدفع", variant: "destructive" });
      return;
    }
    if (!proofId) {
      toast({ title: "ارفع إثبات الدفع", variant: "destructive" });
      return;
    }
    create.mutate(
      {
        data: {
          type: "buy",
          amountLyd: n,
          paymentMethod,
          proofAttachmentId: proofId,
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
              <div className="text-xs text-muted-foreground">ستستلم تقريباً</div>
              <div className="font-mono tabular-nums font-semibold text-primary">
                <bdi dir="ltr">{fmtUsdt(usdtPreview)}</bdi> USDT
              </div>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="amt">المبلغ بالدينار الليبي</Label>
              <Input
                id="amt"
                dir="ltr"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={pub?.minOrderLyd ?? 100}
                max={pub?.maxOrderLyd ?? 100000}
                value={amountLyd}
                onChange={(e) => setAmountLyd(e.target.value)}
                placeholder="500"
                className="font-mono mt-2"
                required
              />
              {pub && (
                <p className="text-xs text-muted-foreground mt-1">
                  الحد الأدنى {pub.minOrderLyd} د.ل · الحد الأعلى {pub.maxOrderLyd} د.ل
                </p>
              )}
            </div>

            <div>
              <Label>وسيلة الدفع</Label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                {(pub?.paymentMethodsBuy ?? []).map((m) => (
                  <Button
                    key={m}
                    type="button"
                    variant={paymentMethod === m ? "default" : "outline"}
                    onClick={() => setPaymentMethod(m)}
                  >
                    {PAYMENT_LABEL[m] ?? m}
                  </Button>
                ))}
              </div>
            </div>

            {pub?.bankInstructions && (
              <Alert>
                <AlertDescription className="whitespace-pre-wrap text-sm">
                  <div className="font-semibold mb-1">تعليمات الدفع</div>
                  {pub.bankInstructions}
                </AlertDescription>
              </Alert>
            )}

            <div>
              <Label>إثبات الدفع (صورة الإيصال)</Label>
              <div className="mt-2">
                <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary hover:bg-primary/5 transition-colors">
                  {upload.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : proofId ? (
                    <CheckCircle2 className="w-4 h-4 text-primary" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span className="text-sm">
                    {proofId ? `تم: ${proofName}` : "اضغط لرفع صورة الإيصال"}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => void handleFile(e.target.files?.[0])}
                  />
                </label>
                <p className="text-xs text-muted-foreground mt-1">
                  حتى 6 ميجابايت. الصور أو PDF.
                </p>
              </div>
            </div>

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
