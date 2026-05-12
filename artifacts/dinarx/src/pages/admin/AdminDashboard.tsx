import { useGetAdminStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users,
  ShoppingCart,
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock,
  CheckCircle2,
  XCircle,
  PlayCircle,
  Wallet,
  Coins,
} from "lucide-react";
import { fmtLyd, fmtUsdt } from "@/lib/orderHelpers";

function Stat({
  label,
  value,
  icon: Icon,
  hint,
  tone,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  hint?: string;
  tone?: "default" | "warn" | "good" | "bad" | "info";
}) {
  const toneClass =
    tone === "warn"
      ? "text-amber-500 bg-amber-500/10"
      : tone === "good"
      ? "text-emerald-500 bg-emerald-500/10"
      : tone === "bad"
      ? "text-destructive bg-destructive/10"
      : tone === "info"
      ? "text-blue-500 bg-blue-500/10"
      : "text-primary bg-primary/10";
  return (
    <Card>
      <CardContent className="pt-6 space-y-2">
        <div className="flex items-center justify-between">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${toneClass}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums">{value}</div>
        </div>
        <div>
          <div className="text-sm font-semibold">{label}</div>
          {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const { data: s, isLoading } = useGetAdminStats({
    query: { queryKey: ["/api/admin/stats"] as const, refetchInterval: 10000 },
  });

  if (isLoading || !s) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <Card>
        <CardHeader>
          <CardTitle>طلبات قيد الانتظار</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat
              label="بانتظار المراجعة"
              value={s.pendingOrders}
              icon={Clock}
              tone="warn"
            />
            <Stat
              label="قيد المعالجة"
              value={s.processingOrders}
              icon={PlayCircle}
              tone="info"
            />
            <Stat label="مكتمل" value={s.completedOrders} icon={CheckCircle2} tone="good" />
            <Stat label="مرفوض" value={s.rejectedOrders} icon={XCircle} tone="bad" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>اليوم</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Stat label="إجمالي الطلبات" value={s.ordersToday} icon={ShoppingCart} />
            <Stat label="طلبات شراء" value={s.buyOrdersToday} icon={ArrowDownToLine} />
            <Stat label="طلبات بيع" value={s.sellOrdersToday} icon={ArrowUpFromLine} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>حجم التداول (آخر 24 ساعة، المكتمل فقط)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Stat
              label="حجم بالدينار"
              value={fmtLyd(s.volumeLyd24h)}
              icon={Wallet}
              hint="LYD"
              tone="info"
            />
            <Stat
              label="حجم بالـ USDT"
              value={fmtUsdt(s.volumeUsdt24h)}
              icon={Coins}
              hint="USDT"
              tone="good"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>المستخدمون</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Stat label="إجمالي المستخدمين" value={s.totalUsers} icon={Users} />
            <Stat label="نشطون" value={s.activeUsers} icon={Users} tone="good" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
