import { useState } from "react";
import { useCreateFeedback } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Star, MessageSquare, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const RATING_LABELS: Record<number, string> = {
  1: "سيّء جداً",
  2: "سيّء",
  3: "مقبول",
  4: "جيّد",
  5: "ممتاز",
};

export default function Feedback() {
  const { toast } = useToast();
  const create = useCreateFeedback();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      toast({ title: "اختر تقييماً من 1 إلى 5 نجوم", variant: "destructive" });
      return;
    }
    create.mutate(
      { data: { rating, comment: comment.trim() || undefined } },
      {
        onSuccess: () => {
          setDone(true);
          toast({ title: "شكراً لتقييمك!" });
        },
        onError: () => toast({ title: "تعذّر إرسال التقييم", variant: "destructive" }),
      },
    );
  };

  if (done) {
    return (
      <div className="max-w-2xl">
        <Card>
          <CardContent className="py-12 flex flex-col items-center gap-4 text-center">
            <CheckCircle2 className="w-12 h-12 text-primary" />
            <h2 className="text-xl font-bold">شكراً لمشاركتك رأيك</h2>
            <p className="text-muted-foreground text-sm">
              تقييمك يساعدنا على تحسين الخدمة. سنأخذ ملاحظاتك بعين الاعتبار.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setDone(false);
                setRating(0);
                setComment("");
              }}
            >
              إرسال تقييم آخر
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            تقييم تجربتك
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-6">
            <div>
              <Label className="block mb-3">كيف كانت تجربتك مع DinarX؟</Label>
              <div className="flex items-center justify-center gap-2 py-4">
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = (hover || rating) >= n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      onMouseEnter={() => setHover(n)}
                      onMouseLeave={() => setHover(0)}
                      className="p-1 transition-transform hover:scale-110"
                      aria-label={`${n} نجوم`}
                    >
                      <Star
                        className={cn(
                          "w-10 h-10 transition-colors",
                          active
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-muted-foreground/40",
                        )}
                      />
                    </button>
                  );
                })}
              </div>
              <div className="text-center text-sm text-muted-foreground h-5">
                {(hover || rating) > 0 ? RATING_LABELS[hover || rating] : "اضغط على النجوم لاختيار تقييمك"}
              </div>
            </div>

            <div>
              <Label htmlFor="cmt">ملاحظات إضافية (اختياري)</Label>
              <Textarea
                id="cmt"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={5}
                placeholder="ما الذي أعجبك؟ ما الذي يمكن تحسينه؟"
                className="mt-2"
                maxLength={2000}
              />
              <p className="text-xs text-muted-foreground mt-1 text-left">
                {comment.length}/2000
              </p>
            </div>

            <Button type="submit" className="w-full" disabled={create.isPending || rating < 1}>
              {create.isPending && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
              إرسال التقييم
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
