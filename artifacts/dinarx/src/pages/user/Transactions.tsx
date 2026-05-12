import { useState } from "react";
import { useListMyTransactions } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Receipt } from "lucide-react";

const typeLabels: Record<string, string> = {
  buy: "شراء",
  sell: "بيع",
  deposit: "إيداع",
  withdraw: "سحب",
};

const statusLabels: Record<string, string> = {
  pending: "قيد الانتظار",
  completed: "مكتمل",
  rejected: "مرفوض",
};

const statusVariant: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
  pending: "outline",
  completed: "default",
  rejected: "destructive",
};

export default function Transactions() {
  const { data, isLoading } = useListMyTransactions();
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filtered = (data ?? []).filter((t) => {
    if (typeFilter !== "all" && t.type !== typeFilter) return false;
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-primary" />
            سجل المعاملات
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-4">
            {["all", "buy", "sell", "deposit", "withdraw"].map((t) => (
              <Button
                key={t}
                variant={typeFilter === t ? "default" : "outline"}
                size="sm"
                onClick={() => setTypeFilter(t)}
              >
                {t === "all" ? "الكل" : typeLabels[t]}
              </Button>
            ))}
            <div className="w-px h-8 bg-border mx-2" />
            {["all", "pending", "completed", "rejected"].map((s) => (
              <Button
                key={s}
                variant={statusFilter === s ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter(s)}
              >
                {s === "all" ? "كل الحالات" : statusLabels[s]}
              </Button>
            ))}
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">لا توجد معاملات</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">النوع</TableHead>
                  <TableHead className="text-right">المبلغ LYD</TableHead>
                  <TableHead className="text-right">المبلغ USDT</TableHead>
                  <TableHead className="text-right">السعر</TableHead>
                  <TableHead className="text-right">الحالة</TableHead>
                  <TableHead className="text-right">التاريخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>{typeLabels[t.type] ?? t.type}</TableCell>
                    <TableCell className="font-mono tabular-nums"><bdi dir="ltr">{t.amountLyd.toFixed(2)}</bdi></TableCell>
                    <TableCell className="font-mono tabular-nums"><bdi dir="ltr">{t.amountUsdt.toFixed(2)}</bdi></TableCell>
                    <TableCell className="font-mono tabular-nums"><bdi dir="ltr">{t.rate > 0 ? t.rate.toFixed(4) : "—"}</bdi></TableCell>
                    <TableCell><Badge variant={statusVariant[t.status]}>{statusLabels[t.status]}</Badge></TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground"><bdi dir="ltr">{format(new Date(t.createdAt), "yyyy/MM/dd HH:mm")}</bdi></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
