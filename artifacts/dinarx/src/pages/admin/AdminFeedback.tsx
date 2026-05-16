import { useListAdminFeedback } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Star, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            "w-4 h-4",
            n <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30",
          )}
        />
      ))}
    </div>
  );
}

export default function AdminFeedback() {
  const { data, isLoading } = useListAdminFeedback({
    query: { queryKey: ["/api/admin/feedback"] as const },
  });

  const avg = data?.length
    ? (data.reduce((s, f) => s + f.rating, 0) / data.length).toFixed(1)
    : "—";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <MessageSquare className="w-6 h-6" />
          تقييمات المستخدمين
        </h1>
        <div className="text-sm text-muted-foreground">
          متوسط التقييم: <span className="text-foreground font-bold text-lg">{avg}</span>
          {data?.length ? ` من ${data.length} تقييم` : ""}
        </div>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            جارٍ التحميل…
          </CardContent>
        </Card>
      ) : !data?.length ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            لا توجد تقييمات بعد.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.map((f) => (
            <Card key={f.id}>
              <CardContent className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <Stars rating={f.rating} />
                      <span className="text-xs text-muted-foreground">
                        {new Date(f.createdAt).toLocaleString("ar-LY", {
                          timeZone: "Africa/Tripoli",
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                    {f.comment && (
                      <p className="text-sm text-foreground whitespace-pre-wrap">
                        {f.comment}
                      </p>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground text-left shrink-0">
                    {f.userName ? (
                      <>
                        <div className="font-semibold text-foreground">{f.userName}</div>
                        <div dir="ltr">{f.userPhone}</div>
                      </>
                    ) : (
                      <span>مجهول</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
