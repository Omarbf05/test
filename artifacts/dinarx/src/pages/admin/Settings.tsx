import { useEffect, useState } from "react";
import {
  useGetSettings,
  useUpdateSettings,
  useGetMarketPrice,
  getGetSettingsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Settings as SettingsIcon, Loader2, KeyRound, Link as LinkIcon } from "lucide-react";

type Source = "floos" | "coingecko" | "binance" | "manual";

const SOURCE_LABEL: Record<Source, string> = {
  floos: "Floos",
  coingecko: "CoinGecko",
  binance: "Binance",
  manual: "يدوي",
};

export default function Settings() {
  const { data: settings, isLoading } = useGetSettings();
  const { data: live } = useGetMarketPrice({
    query: { refetchInterval: 5000, queryKey: ["/api/market/price"] as const },
  });
  const update = useUpdateSettings();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [form, setForm] = useState({
    autoPricing: true,
    source: "floos" as Source,
    floosApiUrl: "",
    intervalSeconds: 15,
    buyMarginPercent: 2,
    sellMarginPercent: 0,
    bankTransferBuyMarkup: 0.35,
    manualPrice: "" as string,
    usdtDepositAddress: "",
    buyEnabled: true,
    sellEnabled: true,
    paymentMethodsBuy: "bank_transfer,binance,cash",
    paymentMethodsSell: "bank_transfer,local_transfer",
    minOrderLyd: 100,
    maxOrderLyd: 100000,
    bankInstructions: "",
  });

  useEffect(() => {
    if (settings) {
      setForm({
        autoPricing: settings.autoPricing,
        source: settings.source as Source,
        floosApiUrl: settings.floosApiUrl ?? "",
        intervalSeconds: settings.intervalSeconds,
        buyMarginPercent: settings.buyMarginPercent,
        sellMarginPercent: settings.sellMarginPercent,
        bankTransferBuyMarkup: settings.bankTransferBuyMarkup,
        manualPrice: settings.manualPrice == null ? "" : String(settings.manualPrice),
        usdtDepositAddress: settings.usdtDepositAddress ?? "",
        buyEnabled: settings.buyEnabled,
        sellEnabled: settings.sellEnabled,
        paymentMethodsBuy: settings.paymentMethodsBuy,
        paymentMethodsSell: settings.paymentMethodsSell,
        minOrderLyd: settings.minOrderLyd,
        maxOrderLyd: settings.maxOrderLyd,
        bankInstructions: settings.bankInstructions ?? "",
      });
    }
  }, [settings]);

  const save = () => {
    update.mutate(
      {
        data: {
          autoPricing: form.autoPricing,
          source: form.source,
          floosApiUrl: form.floosApiUrl,
          intervalSeconds: form.intervalSeconds,
          buyMarginPercent: form.buyMarginPercent,
          sellMarginPercent: form.sellMarginPercent,
          bankTransferBuyMarkup: form.bankTransferBuyMarkup,
          manualPrice: form.manualPrice ? Number(form.manualPrice) : null,
          usdtDepositAddress: form.usdtDepositAddress,
          buyEnabled: form.buyEnabled,
          sellEnabled: form.sellEnabled,
          paymentMethodsBuy: form.paymentMethodsBuy,
          paymentMethodsSell: form.paymentMethodsSell,
          minOrderLyd: form.minOrderLyd,
          maxOrderLyd: form.maxOrderLyd,
          bankInstructions: form.bankInstructions,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "تم حفظ الإعدادات" });
          qc.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
          qc.invalidateQueries({ queryKey: ["/api/market/price"] as const });
          qc.invalidateQueries({ queryKey: ["/api/market/public-settings"] as const });
        },
        onError: () => toast({ title: "فشل الحفظ", variant: "destructive" }),
      },
    );
  };

  if (isLoading || !settings) return <Skeleton className="h-96 max-w-3xl" />;

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-destructive" />
            الإعدادات
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-muted rounded-lg">
              <div className="text-xs text-muted-foreground">سعر الشراء (للعميل)</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-primary">
                <bdi dir="ltr">{live?.buyPrice.toFixed(4) ?? "—"}</bdi>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                API + {form.buyMarginPercent}%
              </div>
            </div>
            <div className="p-4 bg-muted rounded-lg">
              <div className="text-xs text-muted-foreground">سعر البيع</div>
              <div className="text-2xl font-bold font-mono tabular-nums">
                <bdi dir="ltr">{live?.sellPrice.toFixed(4) ?? "—"}</bdi>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                المصدر: {SOURCE_LABEL[(live?.source as Source) ?? form.source] ?? live?.source}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Toggle
              label="تفعيل طلبات الشراء"
              hint="إيقاف هذا يخفي زر الشراء عن العملاء"
              checked={form.buyEnabled}
              onChange={(v) => setForm({ ...form, buyEnabled: v })}
            />
            <Toggle
              label="تفعيل طلبات البيع"
              hint="إيقاف هذا يخفي زر البيع عن العملاء"
              checked={form.sellEnabled}
              onChange={(v) => setForm({ ...form, sellEnabled: v })}
            />
          </div>

          <div className="border-t border-border pt-4">
            <Toggle
              label="التسعير التلقائي"
              hint="جلب السعر الحقيقي من المصدر المختار"
              checked={form.autoPricing}
              onChange={(v) => setForm({ ...form, autoPricing: v })}
            />
            <div className="mt-4">
              <Label>المصدر</Label>
              <div className="flex gap-2 mt-2 flex-wrap">
                {(["floos", "coingecko", "binance", "manual"] as Source[]).map((s) => (
                  <Button
                    key={s}
                    variant={form.source === s ? "default" : "outline"}
                    size="sm"
                    onClick={() => setForm({ ...form, source: s })}
                  >
                    {SOURCE_LABEL[s]}
                  </Button>
                ))}
              </div>
            </div>
            {form.source === "floos" && (
              <div className="mt-4 rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <KeyRound className="w-4 h-4" />
                  إعداد Floos
                </div>
                <Label htmlFor="floosUrl" className="flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5" /> رابط Floos API
                </Label>
                <Input
                  id="floosUrl"
                  dir="ltr"
                  value={form.floosApiUrl}
                  onChange={(e) => setForm({ ...form, floosApiUrl: e.target.value })}
                  placeholder="https://api.floos.ly/v1/exchange-rate"
                  className="font-mono mt-2 text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  التوكن (FLOOS_API_TOKEN) محفوظ في الإعدادات السرية ويُرسل كـ Bearer.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>تكرار التحديث (ثواني)</Label>
              <Input
                dir="ltr"
                type="number"
                min={5}
                value={form.intervalSeconds}
                onChange={(e) => setForm({ ...form, intervalSeconds: Number(e.target.value) })}
                className="font-mono mt-2"
              />
            </div>
            <div>
              <Label>هامش الشراء (يضاف للسعر) %</Label>
              <Input
                dir="ltr"
                type="number"
                step="0.1"
                value={form.buyMarginPercent}
                onChange={(e) => setForm({ ...form, buyMarginPercent: Number(e.target.value) })}
                className="font-mono mt-2"
              />
              <p className="text-xs text-muted-foreground mt-1">لا يظهر للعميل.</p>
            </div>
            <div>
              <Label>زيادة الشراء عبر تحويل بنكي (LYD لكل USDT)</Label>
              <Input
                dir="ltr"
                type="number"
                step="0.01"
                value={form.bankTransferBuyMarkup}
                onChange={(e) => setForm({ ...form, bankTransferBuyMarkup: Number(e.target.value) })}
                className="font-mono mt-2"
              />
              <p className="text-xs text-muted-foreground mt-1">
                تُضاف فقط على طلبات الشراء المدفوعة بالتحويل البنكي. السعر = سعر البيع + هذه الزيادة.
              </p>
            </div>
            <div>
              <Label>السعر اليدوي (LYD)</Label>
              <Input
                dir="ltr"
                type="number"
                step="0.0001"
                value={form.manualPrice}
                onChange={(e) => setForm({ ...form, manualPrice: e.target.value })}
                placeholder="فعّل اليدوي للاستخدام"
                className="font-mono mt-2"
              />
            </div>
            <div className="md:col-span-2">
              <Label>عنوان استلام USDT (TRC20)</Label>
              <Input
                dir="ltr"
                value={form.usdtDepositAddress}
                onChange={(e) => setForm({ ...form, usdtDepositAddress: e.target.value })}
                placeholder="TXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="font-mono mt-2 text-sm"
              />
              <p className="text-xs text-muted-foreground mt-1">
                يظهر للعملاء في صفحة بيع USDT. اتركه فارغاً لتعطيل البيع.
              </p>
            </div>
          </div>

          <div className="border-t border-border pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>الحد الأدنى للطلب (LYD)</Label>
              <Input
                dir="ltr"
                type="number"
                value={form.minOrderLyd}
                onChange={(e) => setForm({ ...form, minOrderLyd: Number(e.target.value) })}
                className="font-mono mt-2"
              />
            </div>
            <div>
              <Label>الحد الأعلى للطلب (LYD)</Label>
              <Input
                dir="ltr"
                type="number"
                value={form.maxOrderLyd}
                onChange={(e) => setForm({ ...form, maxOrderLyd: Number(e.target.value) })}
                className="font-mono mt-2"
              />
            </div>
            <div>
              <Label>وسائل دفع الشراء</Label>
              <Input
                dir="ltr"
                value={form.paymentMethodsBuy}
                onChange={(e) => setForm({ ...form, paymentMethodsBuy: e.target.value })}
                className="font-mono mt-2 text-sm"
              />
              <p className="text-xs text-muted-foreground mt-1">
                مفصولة بفاصلة. مثل: bank_transfer,binance,cash
              </p>
            </div>
            <div>
              <Label>وسائل استلام البيع</Label>
              <Input
                dir="ltr"
                value={form.paymentMethodsSell}
                onChange={(e) => setForm({ ...form, paymentMethodsSell: e.target.value })}
                className="font-mono mt-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <Label>تعليمات الدفع للمشتري</Label>
              <Textarea
                value={form.bankInstructions}
                onChange={(e) => setForm({ ...form, bankInstructions: e.target.value })}
                placeholder="مثال: حوّل المبلغ على رقم 218910000000 - اسم: شركة DinarX"
                rows={4}
                className="mt-2 text-sm"
              />
              <p className="text-xs text-muted-foreground mt-1">
                تظهر للعملاء عند تقديم طلب شراء.
              </p>
            </div>
          </div>

          <Button onClick={save} disabled={update.isPending} className="w-full md:w-auto">
            {update.isPending && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
            حفظ الإعدادات
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <Label>{label}</Label>
        {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
