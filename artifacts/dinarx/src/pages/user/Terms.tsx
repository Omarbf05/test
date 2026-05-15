import { useGetPublicSettings } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, AlertTriangle } from "lucide-react";

const LAST_UPDATED = "2026-05-15";

export default function Terms() {
  const { data: pub, isLoading } = useGetPublicSettings({
    query: { queryKey: ["/api/market/public-settings"] as const },
  });

  if (isLoading || !pub) {
    return <Skeleton className="h-96 max-w-4xl" />;
  }

  // Surface admin-configured contact channels inside the document so it stays
  // truthful no matter what ops sets in /admin/settings.
  const email = pub.supportEmail || "—";
  const whatsapp = pub.supportWhatsapp || "—";

  return (
    <div className="max-w-4xl space-y-6 leading-loose">
      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-2xl">شروط وأحكام استخدام منصة DinarX</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                آخر تحديث: <bdi dir="ltr">{LAST_UPDATED}</bdi>
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-6 text-sm">
          <p>
            مرحباً بك في منصة <strong>DinarX</strong>. باستخدامك للموقع أو إنشاء
            حساب، فإنك توافق على هذه الشروط والأحكام بالكامل. إذا لم توافق على
            أي بند، يُرجى عدم استخدام المنصة.
          </p>

          <Section n="1" title="تعريف الخدمة">
            <p>
              منصة DinarX هي منصة رقمية ليبية تقدم خدمات بيع وشراء العملات
              الرقمية (USDT) مقابل الدينار الليبي، مع توفير أسعار صرف محدّثة
              مستمدة من مصادر تسعير خارجية موثوقة.
            </p>
          </Section>

          <Section n="2" title="أهلية الاستخدام">
            <ul className="list-disc pr-5 space-y-1">
              <li>يجب أن يكون عمر المستخدم 18 سنة أو أكثر لاستخدام المنصة.</li>
              <li>
                يحق للمنصة طلب إثبات هوية أو معلومات إضافية في أي وقت لضمان
                الأمان ومنع الاحتيال.
              </li>
            </ul>
          </Section>

          <Section n="3" title="إنشاء الحساب والمسؤولية">
            <ul className="list-disc pr-5 space-y-1">
              <li>المستخدم مسؤول عن صحة بياناته عند التسجيل (الاسم، رقم الهاتف، البريد).</li>
              <li>المستخدم مسؤول عن حماية بيانات الدخول وعدم مشاركتها مع أي طرف ثالث.</li>
              <li>أي عملية تتم من خلال حساب المستخدم تُعتبر صادرة منه، ما لم يثبت خلاف ذلك.</li>
            </ul>
          </Section>

          <Section n="4" title="التسعير والعمولات">
            <ul className="list-disc pr-5 space-y-1">
              <li>يتم تحديد سعر الصرف بناءً على مصادر تسعير خارجية (API) حيّة.</li>
              <li>تقوم المنصة بإضافة هامش ربح أو عمولة داخلية على عمليات الشراء.</li>
              <li>
                لا يتم عرض تفاصيل العمولة للمستخدم، ويُعرض السعر النهائي فقط
                قبل تأكيد العملية.
              </li>
              <li>الأسعار قابلة للتغيير في أي لحظة حسب حركة السوق.</li>
            </ul>
          </Section>

          <Section n="5" title="الإيداع والسحب">
            <ul className="list-disc pr-5 space-y-1">
              <li>الإيداع والسحب يخضعان للمراجعة حسب سياسة المنصة.</li>
              <li>قد يتم تأخير بعض العمليات لأسباب أمنية أو للتحقق من المعاملة.</li>
              <li>
                المنصة غير مسؤولة عن أي خطأ ينتج عن إدخال المستخدم لعنوان
                محفظة خاطئ أو بيانات تحويل غير صحيحة.
              </li>
              <li>
                عند بيع USDT يُطلب من العميل رفع لقطة من تحويله على شبكة TRC20،
                ويتم تأكيد العملية بعد مطابقتها مع الشبكة.
              </li>
              <li>
                عند شراء USDT يُطلب من العميل رفع إيصال التحويل البنكي ولقطة
                لعنوان محفظته الخاصة (TRC20)، لضمان وصول USDT للعنوان الصحيح.
              </li>
            </ul>
          </Section>

          <Section n="6" title="مسؤولية المستخدم في التحويلات">
            <p>المستخدم يتحمل المسؤولية الكاملة عن:</p>
            <ul className="list-disc pr-5 space-y-1">
              <li>إرسال USDT إلى عنوان خاطئ.</li>
              <li>إدخال رقم هاتف أو بريد إلكتروني غير صحيح.</li>
              <li>إرسال مبالغ غير مطابقة للطلب.</li>
              <li>إرسال USDT على شبكة غير TRC20 (مثل ERC20 أو BEP20).</li>
            </ul>
            <p className="mt-2 text-destructive font-medium">
              التحويلات الرقمية لا يمكن إلغاؤها أو استرجاعها بعد تنفيذها.
            </p>
          </Section>

          <Section n="7" title="الطرف الثالث (Third Party) وإخلاء المسؤولية">
            <p>
              قد تحتوي المنصة على روابط أو خدمات أو مزودين خارجيين (مثل خدمات
              تسعير، تحويلات، أو بوابات دفع).
            </p>
            <div className="mt-3 p-3 rounded-lg bg-destructive/10 border border-destructive/30 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
              <div className="text-xs">
                المنصة غير مسؤولة عن أي عمليات نصب أو احتيال أو خسائر تحدث
                بسبب طرف ثالث خارج نطاق التحكم المباشر للمنصة، بما في ذلك:
                <ul className="list-disc pr-5 mt-1 space-y-0.5">
                  <li>روابط مزيفة أو صفحات انتحال باسم DinarX.</li>
                  <li>تواصل عبر واتساب أو صفحات غير رسمية تدّعي أنها تمثّل المنصة.</li>
                  <li>عمليات تحويل تمت خارج القنوات الرسمية.</li>
                </ul>
              </div>
            </div>
          </Section>

          <Section n="8" title="منع الاحتيال والاستخدام غير القانوني">
            <p>يُمنع استخدام المنصة في أي نشاط مخالف للقانون، بما في ذلك:</p>
            <ul className="list-disc pr-5 space-y-1">
              <li>غسيل الأموال.</li>
              <li>تمويل أي نشاط غير قانوني.</li>
              <li>استخدام حسابات وهمية أو بيانات مزيّفة.</li>
              <li>محاولة اختراق أو تعطيل النظام.</li>
            </ul>
            <p className="mt-2">ويحق للمنصة:</p>
            <ul className="list-disc pr-5 space-y-1">
              <li>إيقاف الحساب فوراً.</li>
              <li>تجميد الرصيد مؤقتاً.</li>
              <li>طلب إثبات مصدر الأموال عند الحاجة.</li>
            </ul>
          </Section>

          <Section n="9" title="حدود المسؤولية">
            <p>
              تُقدَّم الخدمة كما هي (As Is)، ولا تتحمل المنصة أي مسؤولية عن:
            </p>
            <ul className="list-disc pr-5 space-y-1">
              <li>خسائر بسبب تقلب أسعار العملات الرقمية.</li>
              <li>تأخير الشبكات الرقمية (TRC20 / BEP20 / ERC20).</li>
              <li>
                مشاكل خارجة عن الإرادة مثل انقطاع الإنترنت أو توقف مزوّد الخدمة
                أو توقف API التسعير.
              </li>
            </ul>
          </Section>

          <Section n="10" title="إيقاف أو تعليق الحساب">
            <p>يحق للمنصة تعليق أو إغلاق أي حساب في الحالات التالية:</p>
            <ul className="list-disc pr-5 space-y-1">
              <li>الاشتباه في نشاط غير طبيعي أو احتيالي.</li>
              <li>تقديم معلومات غير صحيحة.</li>
              <li>مخالفة شروط الاستخدام.</li>
              <li>وجود طلب رسمي من الجهات المختصة.</li>
            </ul>
          </Section>

          <Section n="11" title="سياسة النزاعات والشكاوى">
            <ul className="list-disc pr-5 space-y-1">
              <li>
                يجب على المستخدم التواصل مع الدعم الرسمي عبر القنوات المعتمدة
                في صفحة "الدعم".
              </li>
              <li>يتم التعامل مع الطلب حسب بيانات النظام وسجل العمليات.</li>
              <li>قرار المنصة النهائي يعتمد على السجلات الداخلية والتحقق الأمني.</li>
            </ul>
          </Section>

          <Section n="12" title="التعديلات على الشروط">
            <p>
              تحتفظ المنصة بحق تعديل شروط الاستخدام في أي وقت دون إشعار مسبق.
              استمرار استخدامك للمنصة بعد التحديث يعني موافقتك على الشروط
              الجديدة.
            </p>
          </Section>

          <Section n="13" title="التواصل الرسمي">
            <p>القنوات الرسمية المعتمدة لمنصة DinarX هي:</p>
            <ul className="list-disc pr-5 space-y-1">
              <li>
                البريد الإلكتروني: <bdi dir="ltr" className="font-mono">{email}</bdi>
              </li>
              <li>
                رقم واتساب الدعم: <bdi dir="ltr" className="font-mono">{whatsapp}</bdi>
              </li>
              <li>داخل الموقع عبر صفحة "الدعم".</li>
            </ul>
            <div className="mt-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <span>
                المنصة غير مسؤولة عن أي تعامل يتم عبر أرقام أو صفحات غير رسمية.
              </span>
            </div>
          </Section>

          <Section n="14" title="الموافقة النهائية">
            <p>
              باستخدامك لمنصة DinarX، فإنك تُقرّ وتوافق أنك قرأت وفهمت ووافقت
              على جميع الشروط والأحكام المذكورة أعلاه.
            </p>
          </Section>
        </CardContent>
      </Card>
    </div>
  );
}

function Section({
  n,
  title,
  children,
}: {
  n: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-base font-bold mb-2">
        <span className="text-primary">{n})</span> {title}
      </h3>
      <div className="text-muted-foreground space-y-2">{children}</div>
    </section>
  );
}
