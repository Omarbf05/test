import React from "react";
import { StyleSheet, Text } from "react-native";

import { Screen } from "@/components/Screen";
import { useColors } from "@/hooks/useColors";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "١. القبول بالشروط",
    body: "باستخدامك تطبيق DinarX فإنك توافق على جميع الشروط والأحكام الواردة هنا. إذا كنت لا توافق، يرجى عدم استخدام التطبيق.",
  },
  {
    title: "٢. طبيعة الخدمة",
    body: "DinarX منصة وساطة لتسهيل تداول عملة USDT مقابل الدينار الليبي عبر معالجة يدوية. لا نحتفظ بأرصدة العملاء داخل المنصة، ويتم تنفيذ كل عملية بشكل مستقل.",
  },
  {
    title: "٣. الأسعار والعمولات",
    body: "السعر المعروض في التطبيق هو السعر النهائي قبل تأكيد الطلب. يحق للمنصة تعديل الأسعار في أي وقت قبل تنفيذ العملية.",
  },
  {
    title: "٤. الإيداع والسحب",
    body: "يلتزم العميل بإرسال USDT على شبكة TRC20 فقط إلى العنوان المعروض في التطبيق. الإرسال على شبكة أخرى يؤدي إلى ضياع المبلغ. كما يلتزم بصحة بيانات الحساب البنكي المُرسلة.",
  },
  {
    title: "٥. مدة المعالجة",
    body: "تتم معالجة الطلبات يدوياً خلال ساعات العمل الرسمية. قد تتأخر العمليات في حال وجود تحقق إضافي مطلوب.",
  },
  {
    title: "٦. إثبات الهوية",
    body: "يحق للمنصة طلب وثائق إضافية لإثبات هوية العميل أو مصدر الأموال قبل تنفيذ أي عملية.",
  },
  {
    title: "٧. المسؤولية",
    body: "لا تتحمل DinarX أي مسؤولية عن الخسائر الناتجة عن تقلبات السوق، أو الأخطاء في عناوين المحافظ، أو في البيانات البنكية التي يقدمها العميل.",
  },
  {
    title: "٨. الإلغاء والاسترداد",
    body: "بعد تأكيد المعالجة، لا يمكن إلغاء العملية. في حال رفض الطلب، تُعاد الأموال المرسلة بعد خصم رسوم الشبكة.",
  },
  {
    title: "٩. التواصل والدعم",
    body: "جميع التواصل الرسمي يكون عبر القنوات المعتمدة المعروضة داخل التطبيق. لا نمتلك أي حسابات أخرى على وسائل التواصل.",
  },
];

export default function TermsScreen() {
  const c = useColors();
  return (
    <Screen>
      <Text style={[styles.intro, { color: c.mutedForeground }]}>
        آخر تحديث: ١٥ مايو ٢٠٢٦
      </Text>
      {SECTIONS.map((s) => (
        <Text key={s.title} style={[styles.section, { color: c.foreground }]}>
          <Text style={[styles.title, { color: c.foreground }]}>{s.title}{"\n"}</Text>
          <Text style={[styles.body, { color: c.mutedForeground }]}>{s.body}</Text>
        </Text>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontFamily: "Inter_500Medium", fontSize: 12, textAlign: "right" },
  section: { textAlign: "right" },
  title: { fontFamily: "Inter_700Bold", fontSize: 16, lineHeight: 26 },
  body: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 24 },
});
