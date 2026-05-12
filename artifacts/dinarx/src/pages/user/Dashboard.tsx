import { useGetDashboardSummary, useGetMarketPrice } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { ArrowDownToLine, ArrowUpFromLine, Wallet } from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { LineChart, Line, ResponsiveContainer } from "recharts";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary();
  const { data: price, isLoading: isLoadingPrice } = useGetMarketPrice({ query: { refetchInterval: 5000, queryKey: ["/api/market/price"] as const } });

  if (isLoadingSummary || isLoadingPrice) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  if (!summary || !price) return null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">رصيد LYD</CardTitle>
            <Wallet className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              <bdi dir="ltr">{summary.wallet.lydBalance.toFixed(2)}</bdi>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">رصيد USDT</CardTitle>
            <Wallet className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              <bdi dir="ltr">{summary.wallet.usdtBalance.toFixed(2)}</bdi>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">إجمالي القيمة التقديرية (LYD)</CardTitle>
            <div className={`text-xs ${summary.todayChangePercent >= 0 ? "text-green-500" : "text-destructive"}`}>
              <bdi dir="ltr">{summary.todayChangePercent > 0 ? "+" : ""}{summary.todayChangePercent.toFixed(2)}%</bdi>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              <bdi dir="ltr">{summary.totalValueLyd.toFixed(2)}</bdi>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>السعر المباشر</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-end border-b border-border pb-4">
              <div>
                <div className="text-sm text-muted-foreground mb-1">سعر الشراء</div>
                <div className="text-3xl font-bold font-mono text-primary"><bdi dir="ltr">{price.buyPrice.toFixed(2)} LYD</bdi></div>
              </div>
              <div className="text-right">
                <div className="text-sm text-muted-foreground mb-1">سعر البيع</div>
                <div className="text-3xl font-bold font-mono"><bdi dir="ltr">{price.sellPrice.toFixed(2)} LYD</bdi></div>
              </div>
            </div>
            
            <div className="h-32 mt-4">
              {summary.history && summary.history.length > 0 && (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary.history}>
                    <Line type="monotone" dataKey="buyPrice" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="flex gap-4 pt-4">
              <Link href="/buy" className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 flex items-center justify-center gap-2 h-12 rounded-md font-medium transition-colors">
                <ArrowDownToLine className="w-5 h-5" />
                شراء USDT
              </Link>
              <Link href="/sell" className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/80 flex items-center justify-center gap-2 h-12 rounded-md font-medium transition-colors">
                <ArrowUpFromLine className="w-5 h-5" />
                بيع USDT
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>أحدث المعاملات</CardTitle>
          </CardHeader>
          <CardContent>
            {summary.recentTransactions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">لا توجد معاملات حديثة</div>
            ) : (
              <div className="space-y-4">
                {summary.recentTransactions.map(tx => (
                  <div key={tx.id} className="flex justify-between items-center py-2 border-b border-border last:border-0">
                    <div>
                      <div className="font-medium">
                        {tx.type === 'buy' ? 'شراء' : tx.type === 'sell' ? 'بيع' : tx.type === 'deposit' ? 'إيداع' : 'سحب'}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {format(new Date(tx.createdAt), 'yyyy/MM/dd HH:mm')}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-medium">
                        <bdi dir="ltr">{(tx.amountUsdt || tx.amountLyd).toFixed(2)} {tx.amountUsdt ? 'USDT' : 'LYD'}</bdi>
                      </div>
                      <div className={`text-xs ${
                        tx.status === 'completed' ? 'text-green-500' :
                        tx.status === 'pending' ? 'text-yellow-500' : 'text-destructive'
                      }`}>
                        {tx.status === 'completed' ? 'مكتمل' : tx.status === 'pending' ? 'قيد الانتظار' : 'مرفوض'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Link href="/transactions" className="block text-center mt-4 text-sm text-primary hover:underline">
              عرض كل المعاملات
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
