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

export default function BuyScreen() {
  const c = useColors();
  const price = useGetMarketPrice({ query: { refetchInterval: 30_000 } as never });
  const settings = useGetPublicSettings();
  const methods = useListPublicPaymentMethods({ type: "buy" });
  const create = useCreateOrder();

  const [amountLyd, setAmountLyd] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("");
  const [receipt, setReceipt] = useState<{ id: number; uri: string } | null>(null);
  const [wallet, setWallet] = useState<{ id: number; uri: string } | null>(null);
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const baseSell = price.data?.sellPrice ?? 0;
  const markup = settings.data?.bankTransferBuyMarkup ?? 0;
  const effectiveRate =
    paymentMethod === "bank_transfer"
      ? baseSell + Number(markup || 0)
      : price.data?.buyPrice ?? 0;

  const amountNum = Number(amountLyd);
  const usdtPreview = useMemo(() => {
    if (!effectiveRate || !Number.isFinite(amountNum) || amountNum <= 0) return 0;
    return amountNum / effectiveRate;
  }, [amountNum, effectiveRate]);

  const minLyd = settings.data?.minOrderLyd ?? 0;
  const maxLyd = settings.data?.maxOrderLyd ?? Infinity;

  const submit = async () => {
    setErr(null);
    if (!paymentMethod) return setErr("اختر طريقة الدفع");
    if (!amountNum || amountNum < minLyd) return setErr(`الحد الأدنى ${minLyd} د.ل`);
    if (amountNum > maxLyd) return setErr(`الحد الأقصى ${maxLyd} د.ل`);
    if (!receipt) return setErr("ارفع إيصال التحويل البنكي");
    if (!wallet) return setErr("ارفع صورة لمحفظتك (TRC20) لاستلام USDT");
    try {
      const created = await create.mutateAsync({
        data: {
          type: "buy",
          paymentMethod,
          amountLyd: amountNum,
          proofAttachmentId: receipt.id,
          walletProofAttachmentId: wallet.id,
          notes: notes.trim() || undefined,
        },
      });
      Alert.alert("تم استلام طلبك", `رقم الطلب: ${created.orderCode}`);
      setAmountLyd("");
      setReceipt(null);
      setWallet(null);
      setNotes("");
      router.push(`/order/${created.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "تعذر إنشاء الطلب");
    }
  };

  const buyDisabled = !settings.data?.buyEnabled;

  return (
    <Scroller
      contentContainerStyle={[styles.scroll, { backgroundColor: c.background }]}
      keyboardShouldPersistTaps="handled"
    >
      <SectionHeader title="شراء USDT" />
      {buyDisabled ? (
        <Card>
          <Text style={{ color: c.warning, fontFamily: "Inter_600SemiBold", textAlign: "right" }}>
            الشراء متوقّف حالياً. الرجاء المحاولة لاحقاً.
          </Text>
        </Card>
      ) : (
        <>
          <Card>
            <Text style={[styles.lbl, { color: c.mutedForeground }]}>طريقة الدفع</Text>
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
                    {paymentMethod === m.code ? (
                      <View style={[styles.radioDot, { backgroundColor: c.primary }]} />
                    ) : null}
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
              {!methods.data?.length ? (
                <Text style={{ color: c.mutedForeground, textAlign: "right", fontFamily: "Inter_400Regular" }}>
                  لا توجد طرق دفع متاحة حالياً.
                </Text>
              ) : null}
            </View>
          </Card>

          <Card>
            <Input
              label="المبلغ بالدينار الليبي"
              keyboardType="decimal-pad"
              value={amountLyd}
              onChangeText={setAmountLyd}
              placeholder="0.00"
              hint={`الحد ${minLyd} - ${maxLyd === Infinity ? "—" : maxLyd} د.ل`}
            />
            <View style={styles.summary}>
              <View style={styles.sumRow}>
                <Text style={[styles.sumLbl, { color: c.mutedForeground }]}>السعر</Text>
                <Text style={[styles.sumVal, { color: c.foreground }]}>
                  {effectiveRate ? `${formatLyd(effectiveRate)} د.ل / USDT` : "—"}
                </Text>
              </View>
              <View style={styles.sumRow}>
                <Text style={[styles.sumLbl, { color: c.mutedForeground }]}>ستستلم</Text>
                <Text style={[styles.sumVal, { color: c.primary }]}>
                  {usdtPreview ? `${formatUsdt(usdtPreview)} USDT` : "—"}
                </Text>
              </View>
            </View>
          </Card>

          <Card>
            <Text style={[styles.cardTitle, { color: c.foreground }]}>تعليمات الإيداع</Text>
            <Text style={[styles.cardBody, { color: c.mutedForeground }]}>
              {settings.data?.bankInstructions ?? "—"}
            </Text>
          </Card>

          <Card>
            <View style={{ gap: 14 }}>
              <UploadField
                label="إيصال التحويل البنكي"
                required
                value={receipt}
                onChange={setReceipt}
              />
              <UploadField
                label="صورة لمحفظتك TRC20 (عنوان استلام USDT)"
                required
                value={wallet}
                onChange={setWallet}
              />
              <Input label="ملاحظات (اختياري)" value={notes} onChangeText={setNotes} multiline />
            </View>
          </Card>

          {err ? (
            <Text style={[styles.err, { color: c.destructive }]}>{err}</Text>
          ) : null}

          <Button title="إرسال الطلب" onPress={submit} loading={create.isPending} icon="send" />
        </>
      )}
    </Scroller>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120, gap: 14 },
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
  cardTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, textAlign: "right" },
  cardBody: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 6, textAlign: "right", lineHeight: 20 },
  err: { fontFamily: "Inter_500Medium", fontSize: 13, textAlign: "right" },
});
