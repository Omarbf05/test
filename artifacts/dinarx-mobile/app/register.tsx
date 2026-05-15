import { router } from "expo-router";
import React, { useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

const Scroller: React.ComponentType<React.ComponentProps<typeof ScrollView>> =
  Platform.OS === "web" ? ScrollView : (KeyboardAwareScrollView as never);

import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useMobileRegister } from "@workspace/api-client-react";

export default function RegisterScreen() {
  const c = useColors();
  const { signIn } = useAuth();
  const register = useMobileRegister();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async () => {
    setErr(null);
    if (!name.trim() || !phone.trim() || !email.trim() || !password) {
      setErr("الرجاء إدخال جميع الحقول");
      return;
    }
    if (password.length < 8) {
      setErr("كلمة السر يجب أن تكون 8 خانات على الأقل");
      return;
    }
    try {
      const res = await register.mutateAsync({ data: { name: name.trim(), phone: phone.trim(), email: email.trim(), password } });
      await signIn(res.token, res.user);
      router.replace("/(tabs)");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "تعذر إنشاء الحساب");
    }
  };

  return (
    <Scroller
      contentContainerStyle={[styles.scroll, { backgroundColor: c.background }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ gap: 14 }}>
        <Text style={[styles.lead, { color: c.foreground }]}>أنشئ حسابك في دقيقة</Text>
        <Text style={[styles.sub, { color: c.mutedForeground }]}>
          سنحتاج هذه المعلومات لتأكيد طلباتك. جميع البيانات محمية.
        </Text>
        <Input label="الاسم الكامل" value={name} onChangeText={setName} placeholder="مثال: محمد علي" />
        <Input
          label="رقم الهاتف"
          value={phone}
          onChangeText={setPhone}
          placeholder="0911234567"
          keyboardType="phone-pad"
          autoCapitalize="none"
        />
        <Input
          label="البريد الإلكتروني"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Input
          label="كلمة السر (٨ خانات على الأقل)"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          error={err}
        />
        <Button title="إنشاء الحساب" onPress={onSubmit} loading={register.isPending} icon="user-plus" />
      </View>
    </Scroller>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, gap: 20, flexGrow: 1 },
  lead: { fontFamily: "Inter_700Bold", fontSize: 22, textAlign: "right" },
  sub: { fontFamily: "Inter_400Regular", fontSize: 13, textAlign: "right", marginBottom: 8 },
});
