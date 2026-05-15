import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { useColors } from "@/hooks/useColors";
import { formatLyd } from "@/lib/format";

export function PriceCard({
  buy,
  sell,
  loading,
}: {
  buy?: number;
  sell?: number;
  loading?: boolean;
}) {
  const c = useColors();
  return (
    <LinearGradient
      colors={["#0EA5E9", "#0369A1"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.wrap}
    >
      <View style={styles.headerRow}>
        <Text style={styles.label}>سعر اليوم • USDT/LYD</Text>
        <View style={styles.liveDot}>
          <View style={styles.dot} />
          <Text style={styles.liveTxt}>مباشر</Text>
        </View>
      </View>
      {loading ? (
        <ActivityIndicator color="#fff" style={{ marginTop: 16 }} />
      ) : (
        <View style={styles.grid}>
          <View style={styles.cell}>
            <Feather name="arrow-down-right" size={14} color="#E0F2FE" />
            <Text style={styles.cellLabel}>شراء USDT</Text>
            <Text style={styles.cellValue}>{buy != null ? formatLyd(buy) : "—"}</Text>
            <Text style={styles.cellSub}>د.ل</Text>
          </View>
          <View style={[styles.cell, styles.cellRight, { borderColor: "rgba(255,255,255,0.18)" }]}>
            <Feather name="arrow-up-right" size={14} color="#E0F2FE" />
            <Text style={styles.cellLabel}>بيع USDT</Text>
            <Text style={styles.cellValue}>{sell != null ? formatLyd(sell) : "—"}</Text>
            <Text style={styles.cellSub}>د.ل</Text>
          </View>
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 20,
    padding: 18,
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: { color: "#E0F2FE", fontFamily: "Inter_500Medium", fontSize: 13 },
  liveDot: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.2)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: { width: 6, height: 6, borderRadius: 999, backgroundColor: "#22C55E" },
  liveTxt: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 11 },
  grid: { flexDirection: "row-reverse", marginTop: 14 },
  cell: { flex: 1, paddingHorizontal: 8 },
  cellRight: { borderRightWidth: StyleSheet.hairlineWidth },
  cellLabel: { color: "#E0F2FE", fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 4 },
  cellValue: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 28, marginTop: 4 },
  cellSub: { color: "#E0F2FE", fontFamily: "Inter_500Medium", fontSize: 12 },
});
