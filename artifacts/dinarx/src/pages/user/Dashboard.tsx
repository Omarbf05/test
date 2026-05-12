import { Link } from "wouter";
import {
  useGetMarketPrice,
  useGetPublicSettings,
  useListMyOrders,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  TrendingUp,
  Receipt,
  ShieldCheck,
  Clock,
} from "lucide-react";
import {
  STATUS_LABEL,
  STATUS_VARIANT,
  fmtLyd,
  fmtUsdt,
  fmtDate,
} from "@/lib/orderHelpers";

export default function Dashboard() {
  const { data: price } = useGetMarketPrice({
    query: { refetchInterval: 5000, queryKey: ["/api/market/price"] as const },
  });
  const { data: pub } = useGetPublicSettings({
    query: { queryKey: ["/api/market/public-settings"] as const, refetchInterval: 30000 },
  });
  const { data: orders } = useListMyOrders({
    query: { queryKey: ["/api/orders"] as const, refetchInterval: 15000 },
  });

  const recent = (orders ?? []).slice(0, 5);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-primary">
              <ArrowDownToLine className="w-5 h-5" />
              شراء USDT
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono tabular-nums">
              <bdi dir="ltr">{price?.buyPrice.toFixed(4) ?? "—"}</bdi>{" "}
              <span className="text-base text-muted-foreground">LYD</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">سعر USDT الواحد بالدينار</p>
            <Link href="/buy">
              <Button className="w-full mt-4" disabled={!pub?.buyEnabled}>
                {pub?.buyEnabled ? "ابدأ طلب شراء" : "متوقّف مؤقّتاً"}
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <ArrowUpFromLine className="w-5 h-5" />
              بيع USDT
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono tabular-nums">
              <bdi dir="ltr">{price?.sellPrice.toFixed(4) ?? "—"}</bdi>{" "}
              <span className="text-base text-muted-foreground">LYD</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">السعر الذي تستلمه عند البيع</p>
            <Link href="/sell">
              <Button variant="secondary" className="w-full mt-4" disabled={!pub?.sellEnabled}>
                {pub?.sellEnabled ? "ابدأ طلب بيع" : "متوقّف مؤقّتاً"}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">معالجة آمنة</div>
              <div className="text-xs text-muted-foreground">يدوية بإشراف مباشر</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">سرعة تنفيذ</div>
              <div className="text-xs text-muted-foreground">عادةً خلال دقائق</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">أسعار مباشرة</div>
              <div className="text-xs text-muted-foreground">محدّثة كل ثوانٍ</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            آخر الطلبات
          </CardTitle>
          <Link href="/orders">
            <Button variant="ghost" size="sm">
              عرض الكل
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              لا توجد طلبات بعد. ابدأ أول طلب الآن.
            </p>
          ) : (
            <div className="space-y-2">
              {recent.map((o) => (
                <Link key={o.id} href={`/orders`}>
                  <div className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div
                        className={
                          o.type === "buy"
                            ? "w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center"
                            : "w-8 h-8 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center"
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
                          <bdi dir="ltr">{fmtUsdt(o.amountUsdt)}</bdi> USDT
                        </div>
                      </div>
                    </div>
                    <div className="text-end">
                      <Badge variant={STATUS_VARIANT[o.status] ?? "default"}>
                        {STATUS_LABEL[o.status] ?? o.status}
                      </Badge>
                      <div className="text-xs text-muted-foreground mt-1">
                        {fmtDate(o.createdAt)}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
