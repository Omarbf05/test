import React from "react";
import { ScrollView, StyleSheet, View, type ScrollViewProps, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

export function Screen({
  children,
  scroll = true,
  contentStyle,
  refreshControl,
  topInset = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  contentStyle?: ViewStyle;
  refreshControl?: ScrollViewProps["refreshControl"];
  topInset?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  const pad = {
    paddingTop: topInset ? insets.top + 12 : 0,
    paddingBottom: insets.bottom + 96,
    paddingHorizontal: 16,
  };

  if (scroll) {
    return (
      <ScrollView
        style={{ backgroundColor: c.background }}
        contentContainerStyle={[pad, styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    );
  }
  return (
    <View style={[{ flex: 1, backgroundColor: c.background }, pad, contentStyle]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
});
