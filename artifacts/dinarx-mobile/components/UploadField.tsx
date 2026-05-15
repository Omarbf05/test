import React, { useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Feather } from "@expo/vector-icons";

import { useUploadFile } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

export function UploadField({
  label,
  required,
  value,
  onChange,
}: {
  label: string;
  required?: boolean;
  value: { id: number; uri: string } | null;
  onChange: (v: { id: number; uri: string } | null) => void;
}) {
  const c = useColors();
  const upload = useUploadFile();
  const [err, setErr] = useState<string | null>(null);

  const pick = async () => {
    setErr(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== "granted") {
      setErr("نحتاج إذن للوصول إلى الصور");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (!asset.base64) {
      setErr("تعذّر قراءة الصورة");
      return;
    }
    try {
      const res = await upload.mutateAsync({
        data: {
          filename: asset.fileName ?? `upload-${Date.now()}.jpg`,
          mimeType: asset.mimeType ?? "image/jpeg",
          dataB64: asset.base64,
        },
      });
      onChange({ id: res.id, uri: asset.uri });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "فشل رفع الصورة");
    }
  };

  const isUploading = upload.isPending;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: c.mutedForeground }]}>
        {label}
        {required ? " •" : ""}
      </Text>
      <Pressable
        onPress={pick}
        disabled={isUploading}
        style={({ pressed }) => [
          styles.box,
          {
            backgroundColor: c.card,
            borderColor: err ? c.destructive : c.border,
            opacity: pressed || isUploading ? 0.7 : 1,
          },
        ]}
      >
        {isUploading ? (
          <ActivityIndicator color={c.primary} />
        ) : value ? (
          <View style={styles.previewRow}>
            <Image source={{ uri: value.uri }} style={styles.thumb} />
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text style={[styles.previewTxt, { color: c.foreground }]}>تم الرفع</Text>
              <Text style={[styles.changeTxt, { color: c.primary }]}>تغيير الصورة</Text>
            </View>
          </View>
        ) : (
          <View style={styles.placeholder}>
            <Feather name="upload-cloud" size={22} color={c.primary} />
            <Text style={[styles.placeholderTxt, { color: c.foreground }]}>اضغط لاختيار صورة</Text>
            <Text style={[styles.placeholderSub, { color: c.mutedForeground }]}>
              JPG/PNG حتى 6MB
            </Text>
          </View>
        )}
      </Pressable>
      {err ? <Text style={[styles.err, { color: c.destructive }]}>{err}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, textAlign: "right" },
  box: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 14,
    padding: 14,
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholder: { alignItems: "center", gap: 6 },
  placeholderTxt: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  placeholderSub: { fontFamily: "Inter_400Regular", fontSize: 11 },
  previewRow: { flexDirection: "row-reverse", alignItems: "center", gap: 12, width: "100%" },
  thumb: { width: 56, height: 56, borderRadius: 10 },
  previewTxt: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  changeTxt: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2 },
  err: { fontFamily: "Inter_500Medium", fontSize: 12 },
});
