import { useState } from "react";
import {
  useListUsers,
  useUpdateUserStatus,
  getListUsersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Users as UsersIcon, Loader2, ShieldOff, ShieldCheck } from "lucide-react";
import { fmtLyd, fmtDate } from "@/lib/orderHelpers";

export default function Users() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useListUsers({
    query: { queryKey: ["/api/admin/users"] as const, refetchInterval: 30000 },
  });
  const update = useUpdateUserStatus();
  const [busyId, setBusyId] = useState<number | null>(null);

  const toggle = (id: number, current: "active" | "frozen") => {
    const next = current === "active" ? "frozen" : "active";
    setBusyId(id);
    update.mutate(
      { id, data: { status: next } },
      {
        onSuccess: () => {
          toast({ title: next === "frozen" ? "تم تجميد الحساب" : "تم تفعيل الحساب" });
          qc.invalidateQueries({ queryKey: getListUsersQueryKey() });
        },
        onError: () => toast({ title: "فشل التحديث", variant: "destructive" }),
        onSettled: () => setBusyId(null),
      },
    );
  };

  return (
    <Card className="max-w-6xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UsersIcon className="w-5 h-5 text-destructive" />
          المستخدمون
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-48" />
        ) : !data || data.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">لا يوجد مستخدمون.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground border-b border-border">
                  <th className="text-start py-2 px-2">الاسم</th>
                  <th className="text-start py-2 px-2">الهاتف</th>
                  <th className="text-start py-2 px-2">الحالة</th>
                  <th className="text-start py-2 px-2">إجمالي الطلبات</th>
                  <th className="text-start py-2 px-2">المكتمل</th>
                  <th className="text-start py-2 px-2">حجم LYD</th>
                  <th className="text-start py-2 px-2">سُجّل</th>
                  <th className="text-start py-2 px-2"></th>
                </tr>
              </thead>
              <tbody>
                {data.map((u) => (
                  <tr key={u.id} className="border-b border-border">
                    <td className="py-2 px-2 font-semibold">{u.name}</td>
                    <td className="py-2 px-2 font-mono text-xs" dir="ltr">
                      {u.phone}
                    </td>
                    <td className="py-2 px-2">
                      <Badge variant={u.status === "active" ? "outline" : "destructive"}>
                        {u.status === "active" ? "نشط" : "مجمّد"}
                      </Badge>
                    </td>
                    <td className="py-2 px-2 font-mono">{u.totalOrders}</td>
                    <td className="py-2 px-2 font-mono">{u.completedOrders}</td>
                    <td className="py-2 px-2 font-mono">
                      <bdi dir="ltr">{fmtLyd(u.totalVolumeLyd)}</bdi>
                    </td>
                    <td className="py-2 px-2 text-xs text-muted-foreground">
                      {fmtDate(u.createdAt)}
                    </td>
                    <td className="py-2 px-2">
                      <Button
                        variant={u.status === "active" ? "destructive" : "default"}
                        size="sm"
                        disabled={busyId === u.id}
                        onClick={() => toggle(u.id, u.status)}
                      >
                        {busyId === u.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : u.status === "active" ? (
                          <>
                            <ShieldOff className="w-3.5 h-3.5 ml-1.5" />
                            تجميد
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5 ml-1.5" />
                            تفعيل
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
