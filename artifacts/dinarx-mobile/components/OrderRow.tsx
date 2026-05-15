import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColors";
import { formatDateTime, formatLyd, formatUsdt, statusColor, statusLabel } from "@/lib/format";

type OrderLike = {
  id: number;
  orderCode: string;
  type: "buy" | "sell";
  status: string;
  amountLyd: number;
  amountUsdt: number;
  rate: number;
  createdAt: string;
};

export function OrderRow({ order }: { order: OrderLike }) {
  const c = useColors();
  const isBuy = order.type === "buy";
  const color = statusColor(order.status, c);

  return (
    <View style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
      <View
        style={[
          styles.icon,
          { backgroundColor: isBuy ? "rgba(14,165,233,0.12)" : "rgba(245,158,11,0.12)" },
        ]}
      >
        <Feather
          name={isBuy ? "arrow-down-right" : "arrow-up-right"}
          size={20}
          color={isBuy ? c.primary : c.warning}
        />
      </View>
      <View style={{ flex: 1, alignItems: "flex-end" }}>
        <Text style={[styles.code, { color: c.foreground }]}>
          {isBuy ? "شراء" : "بيع"} • {order.orderCode}
        </Text>
        <Text style={[styles.sub, { color: c.mutedForeground }]}>
          {formatDateTime(order.createdAt)}
        </Text>
        <View style={styles.amounts}>
          <Text style={[styles.amt, { color: c.foreground }]}>
            {formatUsdt(order.amountUsdt)} USDT
          </Text>
          <Text style={[styles.dot, { color: c.mutedForeground }]}>•</Text>
          <Text style={[styles.amt, { color: c.foreground }]}>
            {formatLyd(order.amountLyd)} د.ل
          </Text>
        </View>
      </View>
      <View style={[styles.statusPill, { backgroundColor: color + "22" }]}>
        <Text style={[styles.statusTxt, { color }]}>{statusLabel(order.status)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  code: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  sub: { fontFamily: "Inter_400Regular", fontSize: 11, marginTop: 2 },
  amounts: { flexDirection: "row-reverse", gap: 6, marginTop: 6, alignItems: "center" },
  amt: { fontFamily: "Inter_500Medium", fontSize: 13 },
  dot: { fontSize: 12 },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: "flex-start",
  },
  statusTxt: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
});
