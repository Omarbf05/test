import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";

export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.title, { color: c.foreground }]}>{title}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  title: { fontFamily: "Inter_700Bold", fontSize: 18 },
});
