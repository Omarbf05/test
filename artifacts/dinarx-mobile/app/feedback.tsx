import { Feather } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { SectionHeader } from "@/components/SectionHeader";
import { useColors } from "@/hooks/useColors";
import { useCreateFeedback } from "@workspace/api-client-react";

const LABELS: Record<number, string> = {
  1: "سيّء جداً",
  2: "سيّء",
  3: "مقبول",
  4: "جيّد",
  5: "ممتاز",
};

export default function FeedbackScreen() {
  const c = useColors();
  const create = useCreateFeedback();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  const submit = async () => {
    if (rating < 1) {
      Alert.alert("التقييم مطلوب", "اختر من 1 إلى 5 نجوم");
      return;
    }
    try {
      await create.mutateAsync({ data: { rating, comment: comment.trim() || undefined } });
      Alert.alert("شكراً لك!", "تم استلام تقييمك بنجاح.", [
        { text: "حسناً", onPress: () => router.back() },
      ]);
    } catch {
      Alert.alert("خطأ", "تعذّر إرسال التقييم. حاول مرة أخرى.");
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: "تقييم التجربة", headerBackTitle: "رجوع" }} />
      <ScrollView
        contentContainerStyle={[styles.scroll, { backgroundColor: c.background }]}
        keyboardShouldPersistTaps="handled"
      >
        <SectionHeader title="كيف كانت تجربتك مع DinarX؟" />
        <Card>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setRating(n)} style={styles.starBtn}>
                <Feather
                  name="star"
                  size={40}
                  color={n <= rating ? "#FACC15" : c.border}
                  style={n <= rating ? styles.starFilled : undefined}
                />
              </Pressable>
            ))}
          </View>
          <Text style={[styles.ratingLabel, { color: c.mutedForeground }]}>
            {rating > 0 ? LABELS[rating] : "اضغط على النجوم لاختيار تقييمك"}
          </Text>
        </Card>

        <SectionHeader title="ملاحظات إضافية (اختياري)" />
        <Card>
          <TextInput
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={5}
            maxLength={2000}
            placeholder="ما الذي أعجبك؟ ما الذي يمكن تحسينه؟"
            placeholderTextColor={c.mutedForeground}
            style={[
              styles.textarea,
              { color: c.foreground, borderColor: c.border, backgroundColor: c.muted },
            ]}
            textAlign="right"
          />
          <Text style={[styles.counter, { color: c.mutedForeground }]}>{comment.length}/2000</Text>
        </Card>

        <Button
          title="إرسال التقييم"
          onPress={submit}
          loading={create.isPending}
          disabled={rating < 1}
          icon="send"
        />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 60, gap: 12 },
  stars: { flexDirection: "row", justifyContent: "center", gap: 4 },
  starBtn: { padding: 4 },
  starFilled: { textShadowColor: "#FACC1555", textShadowRadius: 4 },
  ratingLabel: { fontFamily: "Inter_500Medium", fontSize: 14, textAlign: "center", marginTop: 8 },
  textarea: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    minHeight: 120,
    textAlignVertical: "top",
  },
  counter: { fontFamily: "Inter_400Regular", fontSize: 11, textAlign: "left", marginTop: 6 },
});
