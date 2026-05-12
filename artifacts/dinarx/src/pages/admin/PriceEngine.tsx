import { useEffect, useState } from "react";
import { useGetPriceSettings, useUpdatePriceSettings, useGetMarketPrice, getGetPriceSettingsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Settings, Loader2 } from "lucide-react";

export default function PriceEngine() {
  const { data: settings, isLoading } = useGetPriceSettings();
  const { data: live } = useGetMarketPrice({ query: { refetchInterval: 5000, queryKey: ["/api/market/price"] as const } });
  const update = useUpdatePriceSettings();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [form, setForm] = useState({
    autoPricing: true,
    source: "coingecko" as "coingecko" | "binance" | "manual",
    intervalSeconds: 10,
    buyMarginPercent: 2,
    sellMarginPercent: 1.5,
    manualPrice: "" as string,
    dailyTradeLimitLyd: 100000,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        autoPricing: settings.autoPricing,
        source: settings.source,
        intervalSeconds: settings.intervalSeconds,
        buyMarginPercent: settings.buyMarginPercent,
        sellMarginPercent: settings.sellMarginPercent,
        manualPrice: settings.manualPrice == null ? "" : String(settings.manualPrice),
        dailyTradeLimitLyd: settings.dailyTradeLimitLyd,
      });
    }
  }, [settings]);

  const save = () => {
    update.mutate(
      {
        data: {
          autoPricing: form.autoPricing,
          source: form.source,
          intervalSeconds: form.intervalSeconds,
          buyMarginPercent: form.buyMarginPercent,
          sellMarginPercent: form.sellMarginPercent,
          manualPrice: form.manualPrice ? Number(form.manualPrice) : null,
          dailyTradeLimitLyd: form.dailyTradeLimitLyd,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "تم حفظ الإعدادات" });
          qc.invalidateQueries({ queryKey: getGetPriceSettingsQueryKey() });
        },
        onError: () => toast({ title: "فشل الحفظ", variant: "destructive" }),
      },
    );
  };

  if (isLoading || !settings) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Settings className="w-5 h-5 text-destructive" /> محرك الأسعار</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-muted rounded-lg">
              <div className="text-xs text-muted-foreground">سعر الشراء الحالي</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-primary"><bdi dir="ltr">{live?.buyPrice.toFixed(4) ?? "—"}</bdi></div>
            </div>
            <div className="p-4 bg-muted rounded-lg">
              <div className="text-xs text-muted-foreground">سعر البيع الحالي</div>
              <div className="text-2xl font-bold font-mono tabular-nums"><bdi dir="ltr">{live?.sellPrice.toFixed(4) ?? "—"}</bdi></div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-4">
            <div>
              <Label>التسعير التلقائي</Label>
              <p className="text-xs text-muted-foreground">جلب السعر الحقيقي من المصدر المختار</p>
            </div>
            <Switch checked={form.autoPricing} onCheckedChange={(v) => setForm({ ...form, autoPricing: v })} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>المصدر</Label>
              <div className="flex gap-2 mt-2">
                {(["coingecko", "binance", "manual"] as const).map((s) => (
                  <Button key={s} variant={form.source === s ? "default" : "outline"} size="sm" onClick={() => setForm({ ...form, source: s })}>{s}</Button>
                ))}
              </div>
            </div>
            <div>
              <Label>تكرار التحديث (ثواني)</Label>
              <Input dir="ltr" type="number" value={form.intervalSeconds} onChange={(e) => setForm({ ...form, intervalSeconds: Number(e.target.value) })} className="font-mono mt-2" />
            </div>
            <div>
              <Label>هامش الشراء %</Label>
              <Input dir="ltr" type="number" step="0.1" value={form.buyMarginPercent} onChange={(e) => setForm({ ...form, buyMarginPercent: Number(e.target.value) })} className="font-mono mt-2" />
            </div>
            <div>
              <Label>هامش البيع %</Label>
              <Input dir="ltr" type="number" step="0.1" value={form.sellMarginPercent} onChange={(e) => setForm({ ...form, sellMarginPercent: Number(e.target.value) })} className="font-mono mt-2" />
            </div>
            <div>
              <Label>السعر اليدوي (LYD)</Label>
              <Input dir="ltr" type="number" step="0.0001" value={form.manualPrice} onChange={(e) => setForm({ ...form, manualPrice: e.target.value })} placeholder="فعّل اليدوي للاستخدام" className="font-mono mt-2" />
            </div>
            <div>
              <Label>حد التداول اليومي (LYD)</Label>
              <Input dir="ltr" type="number" value={form.dailyTradeLimitLyd} onChange={(e) => setForm({ ...form, dailyTradeLimitLyd: Number(e.target.value) })} className="font-mono mt-2" />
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
