import { router } from "expo-router";
import React, { useCallback } from "react";
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { Card } from "@/components/Card";
import { OrderRow } from "@/components/OrderRow";
import { Screen } from "@/components/Screen";
import { SectionHeader } from "@/components/SectionHeader";
import { useColors } from "@/hooks/useColors";
import { useListMyOrders } from "@workspace/api-client-react";

export default function OrdersScreen() {
  const c = useColors();
  const orders = useListMyOrders({ query: { refetchInterval: 20_000 } as never });

  const refreshing = orders.isFetching;
  const onRefresh = useCallback(() => orders.refetch(), [orders]);

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />
      }
    >
      <SectionHeader title="طلباتي" />

      {orders.isLoading ? (
        <ActivityIndicator color={c.primary} style={{ marginTop: 24 }} />
      ) : (orders.data?.length ?? 0) === 0 ? (
        <Card>
          <View style={styles.empty}>
            <Feather name="inbox" size={32} color={c.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: c.foreground }]}>لا توجد طلبات بعد</Text>
            <Text style={[styles.emptySub, { color: c.mutedForeground }]}>
              ابدأ بأول عملية شراء أو بيع.
            </Text>
          </View>
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {orders.data!.map((o) => (
            <Pressable key={o.id} onPress={() => router.push(`/order/${o.id}`)}>
              <OrderRow order={o} />
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: "center", gap: 8, paddingVertical: 28 },
  emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 16 },
  emptySub: { fontFamily: "Inter_400Regular", fontSize: 13, textAlign: "center" },
});
