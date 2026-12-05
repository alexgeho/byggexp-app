import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { spacing, fontSize } from "../../../theme/tokens";

// THE empty state of the app (owner 05.12: one component per kind) — lists,
// pickers, tabs of an order/task, chats, camera. One look everywhere: no
// icon, centred, title 16/600, optional subtitle 14 muted under it.
// `style` is placement only (margins/padding) — never the look.
export function EmptyState({ title, subtitle, style, testID }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  return (
    <View style={[styles.wrap, style]} testID={testID}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    wrap: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: spacing.xxl,
      paddingHorizontal: spacing.xxl,
      gap: spacing.xs,
    },
    title: {
      fontSize: fontSize.subhead,
      fontWeight: "600",
      color: c.textPrimary,
      textAlign: "center",
    },
    subtitle: {
      fontSize: fontSize.body,
      color: c.textMuted,
      textAlign: "center",
    },
  });

export default EmptyState;
