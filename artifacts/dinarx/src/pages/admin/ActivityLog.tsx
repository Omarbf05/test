import { useListActivityLog } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollText } from "lucide-react";
import { fmtDate } from "@/lib/orderHelpers";

const ACTION_LABEL: Record<string, string> = {
  order_processing: "وضع طلب قيد المعالجة",
  order_completed: "إكمال طلب",
  order_rejected: "رفض طلب",
  user_active: "تفعيل حساب",
  user_frozen: "تجميد حساب",
  settings_updated: "تحديث الإعدادات",
};

export default function ActivityLog() {
  const { data, isLoading } = useListActivityLog({
    query: { queryKey: ["/api/admin/activity-log"] as const, refetchInterval: 30000 },
  });

  return (
    <Card className="max-w-5xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScrollText className="w-5 h-5 text-destructive" />
          سجلّ النشاط الإداري
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-48" />
        ) : !data || data.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">لا يوجد نشاط بعد.</p>
        ) : (
          <div className="space-y-2">
            {data.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between p-3 rounded border border-border text-sm"
              >
                <div>
                  <div className="font-semibold">{ACTION_LABEL[e.action] ?? e.action}</div>
                  <div className="text-xs text-muted-foreground">
                    بواسطة {e.adminName}
                    {e.targetType && ` · ${e.targetType}`}
                    {e.targetId != null && ` #${e.targetId}`}
                    {e.details && ` · ${e.details}`}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">
                  {fmtDate(e.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
