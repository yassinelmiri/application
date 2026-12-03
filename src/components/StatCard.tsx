import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { theme } from "../theme";

type Props = {
  label: string;
  value: number | string;
  hint: string;
  tone?: "orange" | "success" | "danger" | "neutral";
};

const tones = {
  orange: theme.colors.orangeBright,
  success: theme.colors.success,
  danger: theme.colors.danger,
  neutral: theme.colors.text,
};

export function StatCard({ label, value, hint, tone = "orange" }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, { color: tones[tone] }]}>{value}</Text>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    minHeight: 112,
    padding: 14,
    gap: 6,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    backgroundColor: theme.colors.surfaceElevated,
  },
  label: { color: "#D5A16F", fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  value: { fontSize: 27, fontWeight: "900", fontVariant: ["tabular-nums"] },
  hint: { color: theme.colors.textMuted, fontSize: 10, lineHeight: 14 },
});
