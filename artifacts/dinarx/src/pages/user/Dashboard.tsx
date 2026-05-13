import { Link } from "wouter";
import {
  useGetMarketPrice,
  useGetPublicSettings,
  useListMyOrders,
  useGetUserSession,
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
  Sparkles,
} from "lucide-react";
import {
  STATUS_LABEL,
  STATUS_VARIANT,
  fmtUsdt,
  fmtDate,
} from "@/lib/orderHelpers";

export default function Dashboard() {
  const { data: session } = useGetUserSession({
    query: { retry: false, queryKey: ["/api/auth/me"] as const },
  });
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
  const firstName = session?.name?.split(" ")[0] ?? "صديقي";
  const spread =
    price && price.buyPrice && price.sellPrice
      ? +(price.buyPrice - price.sellPrice).toFixed(4)
      : null;

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Hero greeting */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card">
        <div className="absolute inset-0 bg-aurora pointer-events-none"></div>
        <div className="absolute inset-0 bg-grid-dots opacity-30 pointer-events-none"></div>
        <div className="relative p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs text-primary mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
              السوق نشط
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              أهلاً، <span className="text-gradient-primary">{firstName}</span>
            </h1>
            <p className="text-sm text-muted-foreground mt-1.5">
              تابع الأسعار اللحظية وابدأ صفقتك التالية بضغطة واحدة.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/buy">
              <Button size="lg" className="h-12 px-6" disabled={!pub?.buyEnabled}>
                <ArrowDownToLine className="w-4 h-4 ml-2" />
                شراء USDT
              </Button>
            </Link>
            <Link href="/sell">
              <Button
                size="lg"
                variant="outline"
                className="h-12 px-6"
                disabled={!pub?.sellEnabled}
              >
                <ArrowUpFromLine className="w-4 h-4 ml-2" />
                بيع USDT
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Live price cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PriceCard
          label="سعر الشراء"
          subtitle="السعر الذي تدفعه لكل USDT"
          value={price?.buyPrice}
          accent="primary"
          icon={<ArrowDownToLine className="w-5 h-5" />}
          actionHref="/buy"
          actionLabel="ابدأ طلب شراء"
          enabled={pub?.buyEnabled ?? true}
        />
        <PriceCard
          label="سعر البيع"
          subtitle="السعر الذي تستلمه لكل USDT"
          value={price?.sellPrice}
          accent="muted"
          icon={<ArrowUpFromLine className="w-5 h-5" />}
          actionHref="/sell"
          actionLabel="ابدأ طلب بيع"
          enabled={pub?.sellEnabled ?? true}
        />
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -translate-y-8 translate-x-8 pointer-events-none"></div>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
              فارق السعر
              <Sparkles className="w-4 h-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono tabular-nums">
              <bdi dir="ltr">{spread !== null ? spread.toFixed(4) : "—"}</bdi>{" "}
              <span className="text-base text-muted-foreground">LYD</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              الفرق بين سعر الشراء والبيع
            </p>
            <div className="mt-4 grid grid-cols-3 gap-1">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-1 rounded-full bg-primary/30"
                  style={{ opacity: 1 - i * 0.3 }}
                ></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Trust strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <TrustBadge
          icon={<ShieldCheck className="w-5 h-5" />}
          title="معالجة آمنة"
          desc="مراجعة يدوية بإشراف مباشر"
        />
        <TrustBadge
          icon={<Clock className="w-5 h-5" />}
          title="سرعة تنفيذ"
          desc="عادةً خلال دقائق"
        />
        <TrustBadge
          icon={<TrendingUp className="w-5 h-5" />}
          title="أسعار مباشرة"
          desc="محدّثة كل ثوانٍ من السوق"
        />
      </div>

      {/* Recent orders */}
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
            <div className="text-center py-12">
              <div className="mx-auto w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-3">
                <Receipt className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">لا توجد طلبات بعد</p>
              <p className="text-xs text-muted-foreground mt-1 mb-4">
                ابدأ أول صفقة الآن واستلمها خلال دقائق.
              </p>
              <Link href="/buy">
                <Button size="sm" disabled={!pub?.buyEnabled}>
                  <ArrowDownToLine className="w-4 h-4 ml-2" />
                  ابدأ أول طلب
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {recent.map((o) => (
                <Link key={o.id} href={`/orders`}>
                  <div className="flex items-center justify-between p-3 rounded-lg border border-border hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer">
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

function PriceCard({
  label,
  subtitle,
  value,
  accent,
  icon,
  actionHref,
  actionLabel,
  enabled,
}: {
  label: string;
  subtitle: string;
  value: number | undefined;
  accent: "primary" | "muted";
  icon: React.ReactNode;
  actionHref: string;
  actionLabel: string;
  enabled: boolean;
}) {
  const accentCls =
    accent === "primary"
      ? "border-primary/30 bg-gradient-to-br from-primary/5 to-transparent"
      : "";
  return (
    <Card className={`relative overflow-hidden ${accentCls}`}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
          {label}
          <span
            className={
              accent === "primary"
                ? "w-8 h-8 rounded-md bg-primary/15 text-primary flex items-center justify-center"
                : "w-8 h-8 rounded-md bg-muted text-muted-foreground flex items-center justify-center"
            }
          >
            {icon}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold font-mono tabular-nums">
          <bdi dir="ltr">{value !== undefined ? value.toFixed(4) : "—"}</bdi>{" "}
          <span className="text-base text-muted-foreground">LYD</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">{subtitle}</p>
        <Link href={actionHref}>
          <Button
            variant={accent === "primary" ? "default" : "secondary"}
            className="w-full mt-4"
            disabled={!enabled}
          >
            {enabled ? actionLabel : "متوقّف مؤقّتاً"}
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}

function TrustBadge({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <Card className="hover:border-primary/40 transition-colors">
      <CardContent className="pt-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs text-muted-foreground">{desc}</div>
        </div>
      </CardContent>
    </Card>
  );
}
