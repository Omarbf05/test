import React, { forwardRef } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { useColors } from "@/hooks/useColors";

type Props = TextInputProps & { label?: string; error?: string | null; hint?: string };

export const Input = forwardRef<TextInput, Props>(function Input(
  { label, error, hint, style, ...rest },
  ref,
) {
  const c = useColors();
  return (
    <View style={styles.wrap}>
      {label ? <Text style={[styles.label, { color: c.mutedForeground }]}>{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={c.mutedForeground}
        style={[
          styles.input,
          {
            backgroundColor: c.card,
            color: c.foreground,
            borderColor: error ? c.destructive : c.border,
          },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text style={[styles.err, { color: c.destructive }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: c.mutedForeground }]}>{hint}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    textAlign: "right",
  },
  err: { fontFamily: "Inter_500Medium", fontSize: 12 },
  hint: { fontFamily: "Inter_400Regular", fontSize: 12 },
});
