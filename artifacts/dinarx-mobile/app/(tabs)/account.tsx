import * as WebBrowser from "expo-web-browser";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { SectionHeader } from "@/components/SectionHeader";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useGetPublicSettings, useMobileLogout } from "@workspace/api-client-react";

export default function AccountScreen() {
  const c = useColors();
  const { user, signOut } = useAuth();
  const settings = useGetPublicSettings();
  const logout = useMobileLogout();

  const openTel = (phone?: string) => {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`).catch(() => undefined);
  };
  const openWhatsapp = (phone?: string) => {
    if (!phone) return;
    const clean = phone.replace(/[^\d+]/g, "");
    Linking.openURL(`https://wa.me/${clean.replace(/^\+/, "")}`).catch(() => undefined);
  };
  const openEmail = (email?: string) => {
    if (!email) return;
    Linking.openURL(`mailto:${email}`).catch(() => undefined);
  };

  const onLogout = async () => {
    try {
      await logout.mutateAsync();
    } catch {
      // ignore — clear local session anyway
    }
    await signOut();
    router.replace("/login");
  };

  return (
    <Screen>
      <View style={styles.userBlock}>
        <View style={[styles.avatar, { backgroundColor: c.primary + "22" }]}>
          <Feather name="user" size={26} color={c.primary} />
        </View>
        <Text style={[styles.name, { color: c.foreground }]}>{user?.name ?? ""}</Text>
        <Text style={[styles.phone, { color: c.mutedForeground }]}>{user?.phone ?? ""}</Text>
        {user?.email ? (
          <Text style={[styles.phone, { color: c.mutedForeground }]}>{user.email}</Text>
        ) : null}
      </View>

      <SectionHeader title="الدعم" />
      <Card padded={false}>
        <ContactRow
          icon="phone"
          label="اتصال"
          value={settings.data?.supportPhone}
          onPress={() => openTel(settings.data?.supportPhone)}
        />
        <Divider />
        <ContactRow
          icon="message-circle"
          label="واتساب"
          value={settings.data?.supportWhatsapp}
          onPress={() => openWhatsapp(settings.data?.supportWhatsapp)}
        />
        <Divider />
        <ContactRow
          icon="mail"
          label="بريد إلكتروني"
          value={settings.data?.supportEmail}
          onPress={() => openEmail(settings.data?.supportEmail)}
        />
      </Card>

      <SectionHeader title="المزيد" />
      <Card padded={false}>
        <ContactRow icon="star" label="تقييم التجربة" onPress={() => router.push("/feedback")} />
        <Divider />
        <ContactRow icon="file-text" label="الشروط والأحكام" onPress={() => router.push("/terms")} />
      </Card>

      <View style={{ marginTop: 12 }}>
        <Button
          title="تسجيل الخروج"
          variant="ghost"
          icon="log-out"
          onPress={onLogout}
          loading={logout.isPending}
        />
      </View>
    </Screen>
  );
}

function ContactRow({
  icon,
  label,
  value,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      <Feather name="chevron-left" size={18} color={c.mutedForeground} />
      <View style={{ flex: 1, alignItems: "flex-end" }}>
        <Text style={[styles.rowLabel, { color: c.foreground }]}>{label}</Text>
        {value ? <Text style={[styles.rowValue, { color: c.mutedForeground }]}>{value}</Text> : null}
      </View>
      <View style={[styles.rowIcon, { backgroundColor: c.primary + "18" }]}>
        <Feather name={icon} size={18} color={c.primary} />
      </View>
    </Pressable>
  );
}

function Divider() {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginHorizontal: 16 }} />;
}

const styles = StyleSheet.create({
  userBlock: { alignItems: "center", paddingVertical: 18, gap: 6 },
  avatar: { width: 72, height: 72, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  name: { fontFamily: "Inter_700Bold", fontSize: 20, marginTop: 6 },
  phone: { fontFamily: "Inter_500Medium", fontSize: 13 },
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowIcon: { width: 36, height: 36, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  rowValue: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
});
