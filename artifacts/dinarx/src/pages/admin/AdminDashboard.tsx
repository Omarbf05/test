import { useGetAdminStats, useGetAdminVolumeSeries } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, TrendingUp, Wallet, Receipt, AlertCircle, Activity } from "lucide-react";
import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

function StatCard({ icon: Icon, label, value, hint, accent }: { icon: React.ElementType; label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className={"text-2xl font-bold font-mono tabular-nums " + (accent ? "text-primary" : "")}><bdi dir="ltr">{value}</bdi></div>
            {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
          </div>
          <div className="p-2 rounded-md bg-muted">
            <Icon className="w-5 h-5 text-muted-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const { data: stats, isLoading } = useGetAdminStats();
  const { data: series } = useGetAdminVolumeSeries();

  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="إجمالي المستخدمين" value={stats.totalUsers.toString()} hint={`${stats.activeUsers} نشط`} />
        <StatCard icon={Activity} label="عمليات (24س)" value={stats.totalTrades24h.toString()} />
        <StatCard icon={Wallet} label="حجم التداول 24س (LYD)" value={stats.totalVolumeLyd24h.toLocaleString()} />
        <StatCard icon={Wallet} label="حجم التداول 24س (USDT)" value={stats.totalVolumeUsdt24h.toLocaleString()} />
        <StatCard icon={TrendingUp} label="ربح 24س (LYD)" value={stats.profitLyd24h.toLocaleString()} accent />
        <StatCard icon={TrendingUp} label="إجمالي الربح (LYD)" value={stats.profitLydAllTime.toLocaleString()} accent />
        <StatCard icon={Receipt} label="معاملات معلّقة" value={stats.pendingTransactions.toString()} />
        <StatCard icon={AlertCircle} label="حسابات غير نشطة" value={(stats.totalUsers - stats.activeUsers).toString()} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>الحجم والأرباح — آخر 14 يوم</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer>
              <ComposedChart data={series ?? []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="vol" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeOpacity={0.1} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 12 }} />
                <Area type="monotone" dataKey="volumeLyd" stroke="hsl(var(--primary))" fill="url(#vol)" name="الحجم LYD" />
                <Line type="monotone" dataKey="profitLyd" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} name="الربح LYD" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
