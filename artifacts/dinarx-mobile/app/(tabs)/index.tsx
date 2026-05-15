import { router } from "expo-router";
import React, { useCallback } from "react";
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { Card } from "@/components/Card";
import { OrderRow } from "@/components/OrderRow";
import { PriceCard } from "@/components/PriceCard";
import { Screen } from "@/components/Screen";
import { SectionHeader } from "@/components/SectionHeader";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import {
  useGetMarketPrice,
  useGetPublicSettings,
  useListMyOrders,
} from "@workspace/api-client-react";

export default function HomeScreen() {
  const c = useColors();
  const { user } = useAuth();
  const price = useGetMarketPrice({ query: { refetchInterval: 30_000 } as never });
  const settings = useGetPublicSettings();
  const orders = useListMyOrders();

  const refreshing = price.isFetching || orders.isFetching;
  const onRefresh = useCallback(() => {
    price.refetch();
    settings.refetch();
    orders.refetch();
  }, [price, settings, orders]);

  const recent = (orders.data ?? []).slice(0, 3);

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />
      }
    >
      <View style={styles.header}>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.hello, { color: c.mutedForeground }]}>مرحباً</Text>
          <Text style={[styles.name, { color: c.foreground }]}>{user?.name ?? ""}</Text>
        </View>
        <View style={[styles.avatar, { backgroundColor: c.primary + "22" }]}>
          <Feather name="user" size={22} color={c.primary} />
        </View>
      </View>

      <PriceCard buy={price.data?.buyPrice} sell={price.data?.sellPrice} loading={price.isLoading} />

      <View style={styles.actions}>
        <ActionTile
          icon="arrow-down-circle"
          label="شراء USDT"
          color={c.primary}
          disabled={!settings.data?.buyEnabled}
          onPress={() => router.push("/(tabs)/buy")}
        />
        <ActionTile
          icon="arrow-up-circle"
          label="بيع USDT"
          color={c.warning}
          disabled={!settings.data?.sellEnabled}
          onPress={() => router.push("/(tabs)/sell")}
        />
        <ActionTile
          icon="list"
          label="طلباتي"
          color={c.success}
          onPress={() => router.push("/(tabs)/orders")}
        />
      </View>

      <SectionHeader
        title="آخر الطلبات"
        action={
          <Pressable onPress={() => router.push("/(tabs)/orders")}>
            <Text style={[styles.link, { color: c.primary }]}>عرض الكل</Text>
          </Pressable>
        }
      />

      {orders.isLoading ? (
        <ActivityIndicator color={c.primary} style={{ marginTop: 12 }} />
      ) : recent.length === 0 ? (
        <Card>
          <View style={{ alignItems: "center", gap: 8, paddingVertical: 10 }}>
            <Feather name="inbox" size={26} color={c.mutedForeground} />
            <Text style={{ color: c.mutedForeground, fontFamily: "Inter_500Medium" }}>
              لا توجد طلبات بعد
            </Text>
          </View>
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {recent.map((o) => (
            <Pressable key={o.id} onPress={() => router.push(`/order/${o.id}`)}>
              <OrderRow order={o} />
            </Pressable>
          ))}
        </View>
      )}

      {settings.data?.bankInstructions ? (
        <Card>
          <Text style={[styles.cardTitle, { color: c.foreground }]}>تعليمات الإيداع</Text>
          <Text style={[styles.cardBody, { color: c.mutedForeground }]} numberOfLines={6}>
            {settings.data.bankInstructions}
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}

function ActionTile({
  icon,
  label,
  color,
  onPress,
  disabled,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => !disabled && onPress()}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: c.card,
          borderColor: c.border,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={[styles.tileIcon, { backgroundColor: color + "22" }]}>
        <Feather name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.tileLabel, { color: c.foreground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  avatar: { width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  hello: { fontFamily: "Inter_400Regular", fontSize: 13 },
  name: { fontFamily: "Inter_700Bold", fontSize: 18, marginTop: 2 },
  actions: { flexDirection: "row-reverse", gap: 10 },
  tile: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
    gap: 8,
  },
  tileIcon: { width: 40, height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  tileLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  link: { fontFamily: "Inter_500Medium", fontSize: 13 },
  cardTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, textAlign: "right" },
  cardBody: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 8, textAlign: "right", lineHeight: 20 },
});
