import { useState } from "react";
import {
  useListAllTransactions,
  useApproveTransaction,
  useRejectTransaction,
  getListAllTransactionsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Check, X } from "lucide-react";

const typeLabels: Record<string, string> = { buy: "شراء", sell: "بيع", deposit: "إيداع", withdraw: "سحب" };
const statusLabels: Record<string, string> = { pending: "قيد الانتظار", completed: "مكتمل", rejected: "مرفوض" };
const statusVariant: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
  pending: "outline", completed: "default", rejected: "destructive",
};

export default function AdminTransactions() {
  const { data, isLoading } = useListAllTransactions();
  const approve = useApproveTransaction();
  const reject = useRejectTransaction();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "pending">("all");

  const refresh = () => qc.invalidateQueries({ queryKey: getListAllTransactionsQueryKey() });

  const rows = (data ?? []).filter((t) => (filter === "pending" ? t.status === "pending" : true));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ArrowRightLeft className="w-5 h-5 text-destructive" /> كل المعاملات</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-4">
          <Button size="sm" variant={filter === "all" ? "default" : "outline"} onClick={() => setFilter("all")}>الكل</Button>
          <Button size="sm" variant={filter === "pending" ? "default" : "outline"} onClick={() => setFilter("pending")}>قيد الانتظار</Button>
        </div>
        {isLoading ? (
          <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : rows.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">لا توجد معاملات</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">المستخدم</TableHead>
                <TableHead className="text-right">النوع</TableHead>
                <TableHead className="text-right">LYD</TableHead>
                <TableHead className="text-right">USDT</TableHead>
                <TableHead className="text-right">الطريقة</TableHead>
                <TableHead className="text-right">الحالة</TableHead>
                <TableHead className="text-right">التاريخ</TableHead>
                <TableHead className="text-right">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <div className="font-medium">{t.userName}</div>
                    <div className="text-xs text-muted-foreground">#{t.userId}</div>
                  </TableCell>
                  <TableCell>{typeLabels[t.type] ?? t.type}</TableCell>
                  <TableCell className="font-mono tabular-nums"><bdi dir="ltr">{t.amountLyd.toFixed(2)}</bdi></TableCell>
                  <TableCell className="font-mono tabular-nums"><bdi dir="ltr">{t.amountUsdt.toFixed(2)}</bdi></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{t.method ?? "—"}</TableCell>
                  <TableCell><Badge variant={statusVariant[t.status]}>{statusLabels[t.status]}</Badge></TableCell>
                  <TableCell className="text-xs font-mono"><bdi dir="ltr">{format(new Date(t.createdAt), "yyyy/MM/dd HH:mm")}</bdi></TableCell>
                  <TableCell>
                    {t.status === "pending" && (t.type === "deposit" || t.type === "withdraw") ? (
                      <div className="flex gap-1">
                        <Button size="sm" onClick={() => {
                          approve.mutate({ id: t.id }, {
                            onSuccess: () => { toast({ title: "تمت الموافقة" }); refresh(); },
                            onError: (e: unknown) => toast({ title: "فشل", description: (e as Error)?.message, variant: "destructive" }),
                          });
                        }}>
                          <Check className="w-3 h-3" />
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => {
                          reject.mutate({ id: t.id }, {
                            onSuccess: () => { toast({ title: "تم الرفض" }); refresh(); },
                          });
                        }}>
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
