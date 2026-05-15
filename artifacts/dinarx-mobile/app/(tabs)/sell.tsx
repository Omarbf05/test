import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { Platform, ScrollView } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

const Scroller: React.ComponentType<React.ComponentProps<typeof ScrollView>> =
  Platform.OS === "web" ? ScrollView : (KeyboardAwareScrollView as never);
import { Feather } from "@expo/vector-icons";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Input } from "@/components/Input";
import { SectionHeader } from "@/components/SectionHeader";
import { UploadField } from "@/components/UploadField";
import { useColors } from "@/hooks/useColors";
import { formatLyd, formatUsdt } from "@/lib/format";
import {
  useCreateOrder,
  useGetMarketPrice,
  useGetPublicSettings,
  useListPublicPaymentMethods,
} from "@workspace/api-client-react";

export default function SellScreen() {
  const c = useColors();
  const price = useGetMarketPrice({ query: { refetchInterval: 30_000 } as never });
  const settings = useGetPublicSettings();
  const methods = useListPublicPaymentMethods({ type: "sell" });
  const create = useCreateOrder();

  const [amountUsdt, setAmountUsdt] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("");
  const [crypto, setCrypto] = useState<{ id: number; uri: string } | null>(null);
  const [bankName, setBankName] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankIban, setBankIban] = useState("");
  const [bankPhone, setBankPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const rate = price.data?.sellPrice ?? 0;
  const usdtNum = Number(amountUsdt);
  const lydPreview = useMemo(() => {
    if (!rate || !Number.isFinite(usdtNum) || usdtNum <= 0) return 0;
    return usdtNum * rate;
  }, [usdtNum, rate]);

  const minLyd = settings.data?.minOrderLyd ?? 0;
  const maxLyd = settings.data?.maxOrderLyd ?? Infinity;

  const copy = async (s?: string | null) => {
    if (!s) return;
    await Clipboard.setStringAsync(s);
    Alert.alert("تم النسخ");
  };

  const submit = async () => {
    setErr(null);
    if (!paymentMethod) return setErr("اختر طريقة الاستلام");
    if (!usdtNum || usdtNum <= 0) return setErr("أدخل كمية USDT");
    if (lydPreview < minLyd) return setErr(`الحد الأدنى ${minLyd} د.ل`);
    if (lydPreview > maxLyd) return setErr(`الحد الأقصى ${maxLyd} د.ل`);
    if (!crypto) return setErr("ارفع إثبات تحويل USDT");
    if (!bankAccountName.trim() || !bankAccountNumber.trim())
      return setErr("أدخل بيانات الحساب البنكي");
    try {
      const created = await create.mutateAsync({
        data: {
          type: "sell",
          paymentMethod,
          amountUsdt: usdtNum,
          cryptoProofAttachmentId: crypto.id,
          bankName: bankName.trim() || undefined,
          bankAccountName: bankAccountName.trim(),
          bankAccountNumber: bankAccountNumber.trim(),
          bankIban: bankIban.trim() || undefined,
          bankPhone: bankPhone.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      });
      Alert.alert("تم استلام طلبك", `رقم الطلب: ${created.orderCode}`);
      setAmountUsdt("");
      setCrypto(null);
      setNotes("");
      router.push(`/order/${created.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "تعذر إنشاء الطلب");
    }
  };

  const sellDisabled = !settings.data?.sellEnabled;
  const depositAddr = settings.data?.usdtDepositAddress;

  return (
    <Scroller
      contentContainerStyle={[styles.scroll, { backgroundColor: c.background }]}
      keyboardShouldPersistTaps="handled"
    >
      <SectionHeader title="بيع USDT" />

      {sellDisabled || !depositAddr ? (
        <Card>
          <Text style={{ color: c.warning, fontFamily: "Inter_600SemiBold", textAlign: "right" }}>
            البيع متوقّف حالياً. الرجاء المحاولة لاحقاً.
          </Text>
        </Card>
      ) : (
        <>
          <Card>
            <Text style={[styles.cardTitle, { color: c.foreground }]}>عنوان إيداع USDT (TRC20)</Text>
            <Text style={[styles.addr, { color: c.foreground, backgroundColor: c.muted }]} selectable>
              {depositAddr}
            </Text>
            <Pressable onPress={() => copy(depositAddr)} style={[styles.copyBtn, { borderColor: c.primary }]}>
              <Feather name="copy" size={14} color={c.primary} />
              <Text style={{ color: c.primary, fontFamily: "Inter_600SemiBold", fontSize: 13 }}>
                نسخ العنوان
              </Text>
            </Pressable>
            <Text style={[styles.warn, { color: c.warning }]}>
              تأكد من استخدام شبكة TRC20 فقط. أي شبكة أخرى = ضياع المبلغ.
            </Text>
          </Card>

          <Card>
            <Text style={[styles.lbl, { color: c.mutedForeground }]}>طريقة استلام الدينار</Text>
            <View style={{ gap: 8, marginTop: 8 }}>
              {(methods.data ?? []).map((m) => (
                <Pressable
                  key={m.code}
                  onPress={() => setPaymentMethod(m.code)}
                  style={[
                    styles.pmRow,
                    {
                      borderColor: paymentMethod === m.code ? c.primary : c.border,
                      backgroundColor: paymentMethod === m.code ? c.primary + "12" : "transparent",
                    },
                  ]}
                >
                  <View style={[styles.radio, { borderColor: paymentMethod === m.code ? c.primary : c.border }]}>
                    {paymentMethod === m.code ? <View style={[styles.radioDot, { backgroundColor: c.primary }]} /> : null}
                  </View>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={[styles.pmName, { color: c.foreground }]}>{m.label}</Text>
                    {m.instructions ? (
                      <Text style={[styles.pmDesc, { color: c.mutedForeground }]} numberOfLines={2}>
                        {m.instructions}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              ))}
            </View>
          </Card>

          <Card>
            <Input
              label="كمية USDT"
              keyboardType="decimal-pad"
              value={amountUsdt}
              onChangeText={setAmountUsdt}
              placeholder="0.00"
            />
            <View style={styles.summary}>
              <View style={styles.sumRow}>
                <Text style={[styles.sumLbl, { color: c.mutedForeground }]}>السعر</Text>
                <Text style={[styles.sumVal, { color: c.foreground }]}>
                  {rate ? `${formatLyd(rate)} د.ل / USDT` : "—"}
                </Text>
              </View>
              <View style={styles.sumRow}>
                <Text style={[styles.sumLbl, { color: c.mutedForeground }]}>ستستلم</Text>
                <Text style={[styles.sumVal, { color: c.primary }]}>
                  {lydPreview ? `${formatLyd(lydPreview)} د.ل` : "—"}
                </Text>
              </View>
            </View>
          </Card>

          <Card>
            <UploadField label="إثبات تحويل USDT" required value={crypto} onChange={setCrypto} />
          </Card>

          <Card>
            <Text style={[styles.cardTitle, { color: c.foreground }]}>بيانات الحساب لاستلام الدينار</Text>
            <View style={{ gap: 10, marginTop: 8 }}>
              <Input label="اسم البنك" value={bankName} onChangeText={setBankName} />
              <Input label="اسم صاحب الحساب" value={bankAccountName} onChangeText={setBankAccountName} />
              <Input label="رقم الحساب" value={bankAccountNumber} onChangeText={setBankAccountNumber} />
              <Input label="رقم IBAN (اختياري)" value={bankIban} onChangeText={setBankIban} />
              <Input
                label="رقم الهاتف (للمحافظ الإلكترونية)"
                value={bankPhone}
                onChangeText={setBankPhone}
                keyboardType="phone-pad"
              />
              <Input label="ملاحظات (اختياري)" value={notes} onChangeText={setNotes} multiline />
            </View>
          </Card>

          {err ? <Text style={[styles.err, { color: c.destructive }]}>{err}</Text> : null}

          <Button title="إرسال الطلب" onPress={submit} loading={create.isPending} icon="send" />
        </>
      )}
    </Scroller>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120, gap: 14 },
  cardTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, textAlign: "right" },
  addr: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
    textAlign: "left",
  },
  copyBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: "flex-start",
    marginTop: 10,
  },
  warn: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 10, textAlign: "right" },
  lbl: { fontFamily: "Inter_500Medium", fontSize: 13, textAlign: "right" },
  pmRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  radio: { width: 20, height: 20, borderRadius: 999, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 999 },
  pmName: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  pmDesc: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  summary: { marginTop: 14, gap: 6 },
  sumRow: { flexDirection: "row-reverse", justifyContent: "space-between" },
  sumLbl: { fontFamily: "Inter_500Medium", fontSize: 13 },
  sumVal: { fontFamily: "Inter_700Bold", fontSize: 14 },
  err: { fontFamily: "Inter_500Medium", fontSize: 13, textAlign: "right" },
});
