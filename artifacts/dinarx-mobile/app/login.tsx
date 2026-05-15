import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useMobileLogin } from "@workspace/api-client-react";

export default function LoginScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const login = useMobileLogin();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async () => {
    setErr(null);
    if (!identifier.trim() || !password) {
      setErr("الرجاء إدخال جميع الحقول");
      return;
    }
    try {
      const res = await login.mutateAsync({
        data: { identifier: identifier.trim(), password },
      });
      await signIn(res.token, res.user);
      router.replace("/(tabs)");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "تعذر تسجيل الدخول";
      setErr(msg.includes("401") ? "بيانات الدخول غير صحيحة" : msg);
    }
  };

  const Scroller = Platform.OS === "web" ? ScrollView : KeyboardAwareScrollView;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Scroller
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Image
            source={require("@/assets/images/icon.png")}
            style={styles.logo}
            contentFit="cover"
          />
          <Text style={[styles.brandName, { color: c.foreground }]}>DinarX</Text>
          <Text style={[styles.brandSub, { color: c.mutedForeground }]}>
            منصة تداول USDT بالدينار الليبي
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.title, { color: c.foreground }]}>تسجيل الدخول</Text>
          <View style={{ gap: 14, marginTop: 16 }}>
            <Input
              label="رقم الهاتف أو البريد الإلكتروني"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="0911234567"
              value={identifier}
              onChangeText={setIdentifier}
            />
            <Input
              label="كلمة السر"
              secureTextEntry
              autoCapitalize="none"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              error={err}
            />
            <Button title="دخول" onPress={onSubmit} loading={login.isPending} icon="log-in" />
            <Pressable onPress={() => router.push("/register")}>
              <Text style={[styles.linkTxt, { color: c.primary }]}>
                ليس لديك حساب؟ إنشاء حساب جديد
              </Text>
            </Pressable>
            <Pressable onPress={() => router.push("/terms")}>
              <Text style={[styles.linkTxt, { color: c.mutedForeground, fontSize: 12 }]}>
                بالدخول فإنك توافق على الشروط والأحكام
              </Text>
            </Pressable>
          </View>
        </View>
      </Scroller>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, gap: 28 },
  brand: { alignItems: "center", gap: 8, marginTop: 12 },
  logo: { width: 88, height: 88, borderRadius: 22, marginBottom: 6 },
  brandName: { fontFamily: "Inter_700Bold", fontSize: 28 },
  brandSub: { fontFamily: "Inter_500Medium", fontSize: 13, textAlign: "center" },
  card: { borderRadius: 22, padding: 22, borderWidth: 1 },
  title: { fontFamily: "Inter_700Bold", fontSize: 22, textAlign: "right" },
  linkTxt: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
  },
});
