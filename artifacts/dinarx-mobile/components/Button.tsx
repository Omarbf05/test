import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColors";

type Variant = "primary" | "secondary" | "danger" | "ghost";

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
  icon,
  fullWidth = true,
}: {
  title: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  icon?: keyof typeof Feather.glyphMap;
  fullWidth?: boolean;
}) {
  const c = useColors();

  const bg =
    variant === "primary"
      ? c.primary
      : variant === "danger"
        ? c.destructive
        : variant === "ghost"
          ? "transparent"
          : c.secondary;
  const fg =
    variant === "primary"
      ? c.primaryForeground
      : variant === "danger"
        ? c.destructiveForeground
        : variant === "ghost"
          ? c.primary
          : c.secondaryForeground;
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return;
        if (process.env.EXPO_OS !== "web") {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        }
        onPress?.();
      }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1, alignSelf: fullWidth ? "stretch" : "flex-start" },
        variant === "ghost" && { borderWidth: 1, borderColor: c.border },
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <>
            {icon ? <Feather name={icon} size={18} color={fg} /> : null}
            <Text style={[styles.txt, { color: fg }]}>{title}</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  txt: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
});
