import { useGetPublicSettings } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LifeBuoy, MessageCircle, Phone, Mail, Clock, ShieldCheck } from "lucide-react";

export default function Support() {
  const { data: pub, isLoading } = useGetPublicSettings({
    query: { queryKey: ["/api/market/public-settings"] as const },
  });

  if (isLoading || !pub) {
    return <Skeleton className="h-64 max-w-3xl" />;
  }

  // Normalize a phone number into the digits-only form WhatsApp's wa.me wants.
  const waNumber = pub.supportWhatsapp.replace(/[^\d]/g, "");
  const channels: Channel[] = [];
  if (pub.supportWhatsapp) {
    channels.push({
      icon: <MessageCircle className="w-5 h-5" />,
      label: "واتساب",
      value: pub.supportWhatsapp,
      href: waNumber ? `https://wa.me/${waNumber}` : undefined,
      cta: "محادثة الآن",
      accent: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    });
  }
  if (pub.supportPhone) {
    channels.push({
      icon: <Phone className="w-5 h-5" />,
      label: "اتصال هاتفي",
      value: pub.supportPhone,
      href: `tel:${pub.supportPhone}`,
      cta: "اتصل",
      accent: "text-primary bg-primary/10 border-primary/20",
    });
  }
  if (pub.supportEmail) {
    channels.push({
      icon: <Mail className="w-5 h-5" />,
      label: "البريد الإلكتروني",
      value: pub.supportEmail,
      href: `mailto:${pub.supportEmail}`,
      cta: "أرسل بريداً",
      accent: "text-amber-500 bg-amber-500/10 border-amber-500/20",
    });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Card className="overflow-hidden">
        <div className="relative bg-aurora p-6 border-b border-border">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0 ring-glow-primary">
              <LifeBuoy className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-2xl font-bold">دعم العملاء</h2>
              <p className="text-sm text-muted-foreground mt-1">
                فريقنا حاضر لمساعدتك في أي مشكلة تخص طلباتك أو حسابك. اختر
                الوسيلة الأنسب لك أدناه.
              </p>
            </div>
          </div>
        </div>

        <CardContent className="pt-6 space-y-4">
          {channels.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              لم يقم المسؤول بإعداد قنوات الدعم بعد. يُرجى المحاولة لاحقاً.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {channels.map((c) => (
                <ChannelCard key={c.label} {...c} />
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <InfoTile
              icon={<Clock className="w-4 h-4" />}
              title="أوقات الدعم"
              desc="نرد على رسائلك خلال ساعات قليلة، طوال أيام الأسبوع."
            />
            <InfoTile
              icon={<ShieldCheck className="w-4 h-4" />}
              title="لا نطلب كلمة السر"
              desc="فريقنا لن يطلب منك كلمة السر أو رمز التحقق أبداً."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">قبل ما تتواصل</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            معظم الاستفسارات الشائعة (حالة الطلب، توقيت التحويل، تعديل بيانات
            بنكية) تجد إجابتها في صفحة <strong>طلباتي</strong>.
          </p>
          <p>
            لتسريع الرد، يُفضّل ذكر رقم الطلب (مثال: <code dir="ltr">DX-XXXXXX</code>)
            في أول رسالة.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

type Channel = {
  icon: React.ReactNode;
  label: string;
  value: string;
  href?: string;
  cta: string;
  accent: string;
};

function ChannelCard({ icon, label, value, href, cta, accent }: Channel) {
  const inner = (
    <div className="h-full rounded-xl border border-border bg-card hover:bg-muted/40 transition-colors p-4 flex items-center gap-3">
      <div
        className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${accent}`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm font-mono truncate" dir="ltr">
          {value}
        </div>
      </div>
      <div className="text-xs font-semibold text-primary shrink-0">{cta}</div>
    </div>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="block">
      {inner}
    </a>
  ) : (
    inner
  );
}

function InfoTile({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/40 border border-border/40">
      <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground mt-0.5">{desc}</div>
      </div>
    </div>
  );
}
