import { useLocalSearchParams } from "expo-router";
import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { useColors } from "@/hooks/useColors";
import { formatDateTime, formatLyd, formatUsdt, statusColor, statusLabel } from "@/lib/format";
import { useGetMyOrder } from "@workspace/api-client-react";

export default function OrderDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const idNum = Number(id);
  const order = useGetMyOrder(idNum, { query: { refetchInterval: 20_000 } as never });

  if (order.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator color={c.primary} />
      </Screen>
    );
  }
  if (!order.data) {
    return (
      <Screen>
        <Card>
          <Text style={{ color: c.mutedForeground, textAlign: "right", fontFamily: "Inter_500Medium" }}>
            لم يتم العثور على الطلب.
          </Text>
        </Card>
      </Screen>
    );
  }
  const o = order.data;
  const color = statusColor(o.status, c);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={[styles.statusPill, { backgroundColor: color + "22" }]}>
          <Text style={[styles.statusTxt, { color }]}>{statusLabel(o.status)}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.code, { color: c.foreground }]}>{o.orderCode}</Text>
          <Text style={[styles.date, { color: c.mutedForeground }]}>{formatDateTime(o.createdAt)}</Text>
        </View>
      </View>

      <Card>
        <Row label="نوع العملية" value={o.type === "buy" ? "شراء USDT" : "بيع USDT"} />
        <Row label="المبلغ بالدينار" value={`${formatLyd(o.amountLyd)} د.ل`} />
        <Row label="كمية USDT" value={`${formatUsdt(o.amountUsdt)} USDT`} />
        <Row label="السعر" value={`${formatLyd(o.rate)} د.ل / USDT`} />
        <Row label="طريقة الدفع" value={o.paymentMethod} last />
      </Card>

      {o.rejectionReason ? (
        <Card>
          <Text style={[styles.cardTitle, { color: c.destructive }]}>سبب الرفض</Text>
          <Text style={[styles.body, { color: c.foreground }]}>{o.rejectionReason}</Text>
        </Card>
      ) : null}

      {o.bankName || o.bankAccountName || o.bankAccountNumber ? (
        <Card>
          <Text style={[styles.cardTitle, { color: c.foreground }]}>بيانات الاستلام</Text>
          {o.bankName ? <Row label="البنك" value={o.bankName} /> : null}
          {o.bankAccountName ? <Row label="صاحب الحساب" value={o.bankAccountName} /> : null}
          {o.bankAccountNumber ? <Row label="رقم الحساب" value={o.bankAccountNumber} /> : null}
          {o.bankIban ? <Row label="IBAN" value={o.bankIban} /> : null}
          {o.bankPhone ? <Row label="هاتف" value={o.bankPhone} last /> : null}
        </Card>
      ) : null}

      {o.notes ? (
        <Card>
          <Text style={[styles.cardTitle, { color: c.foreground }]}>ملاحظات</Text>
          <Text style={[styles.body, { color: c.foreground }]}>{o.notes}</Text>
        </Card>
      ) : null}
    </Screen>
  );
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.row, last ? null : { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
      <Text style={[styles.value, { color: c.foreground }]}>{value}</Text>
      <Text style={[styles.label, { color: c.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
  code: { fontFamily: "Inter_700Bold", fontSize: 18 },
  date: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  statusPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  statusTxt: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  row: { flexDirection: "row-reverse", justifyContent: "space-between", paddingVertical: 12 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13 },
  value: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  cardTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, textAlign: "right", marginBottom: 8 },
  body: { fontFamily: "Inter_400Regular", fontSize: 13, textAlign: "right", lineHeight: 20 },
});
