import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../../../theme/ThemeContext";
import { onDark } from "../../../theme/colorUtils";

// THE status badge of the app (owner 05.12: one component per kind) — list
// cards, people, tools, tasks, Egenkontroll, trips, shifts. One look
// everywhere: 28 high, padding 12, radius 12, 13/500. Only the colour pair
// differs, by status:
//   tone              a semantic pair (danger/success/warning/accent/neutral)
//   colors            a { color, backgroundColor } pair (cardStyles.cardBadge*)
//   backgroundColor / color — explicit (e.g. from getWorkerStatusBadge)
//   style             placement only (alignSelf, margins) — never the look
const buildTones = (c) => ({
  danger: { bg: c.dangerSoft, fg: c.danger },
  success: { bg: c.successSoft, fg: c.success },
  warning: { bg: c.warningSoft, fg: c.warning },
  accent: { bg: c.accentSoft, fg: c.accent },
  neutral: {
    bg: onDark(c, c.statusOffDutySoft, "#EAF0F5"),
    fg: onDark(c, c.textSecondary, c.textMuted),
  },
});

export const BADGE_HEIGHT = 28;
const RADIUS = 12;

export const Badge = ({
  label,
  tone = "neutral",
  colors,
  backgroundColor,
  color,
  style,
}) => {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const tones = useMemo(() => buildTones(theme.content), [theme.content]);
  const preset = tones[tone] || tones.neutral;
  const bg = backgroundColor ?? colors?.backgroundColor ?? preset.bg;
  const fg = color ?? colors?.color ?? preset.fg;
  // The soft badge colours are translucent, so a coloured card (e.g. a selected
  // blue row) would show through and muddy them. An opaque base keeps the
  // badge looking exactly the same on any background.
  return (
    <View style={[styles.badge, style]}>
      <View style={[StyleSheet.absoluteFill, styles.base]} />
      <View
        style={[StyleSheet.absoluteFill, styles.tint, { backgroundColor: bg }]}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          { color: fg, fontFamily: theme.text?.fontFamily?.medium },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const createStyles = (c) =>
  StyleSheet.create({
    badge: {
      height: BADGE_HEIGHT,
      paddingHorizontal: 12,
      borderRadius: RADIUS,
      overflow: "hidden",
      flexShrink: 0,
      justifyContent: "center",
      alignItems: "center",
    },
    base: {
      backgroundColor: c.surface,
      borderRadius: RADIUS,
    },
    tint: {
      borderRadius: RADIUS,
    },
    text: {
      fontSize: 13,
      fontWeight: "500",
    },
  });

export default Badge;
