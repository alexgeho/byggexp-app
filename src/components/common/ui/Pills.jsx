import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity } from "react-native";
import { radius, size, spacing } from "../../../theme/tokens";
import { useTheme } from "../../../theme/ThemeContext";

// THE filter / choice pill of the app (owner 05.12: one component per kind).
// Every row of pills — list filters (Alla · Företag · Privat), statuses in
// Ekonomi, hour types in Dagens rapport, absence in Arbetspass, reminder
// intervals, people in Planering, form choices (ChoiceChips) — draws this
// one pill: 40 high (the height of every row control), full radius, 15 text.
//   idle      grey fill (inputSurface), ink text
//   active    filled with the accent (or the option's `color`), white text
//   color     a status colour: idle text in that colour, active fill in it
//   soft      a quiet choice beside the screen's main action — idle outline,
//             active grey fill with ink text (never blue)
export const PILL_HEIGHT = 40;

export function Pill({
  label,
  active = false,
  onPress,
  color,
  soft = false,
  disabled,
  leading,
  style,
  testID,
}) {
  const { theme } = useTheme();
  const c = theme.content;
  const styles = useMemo(() => createStyles(c), [c]);
  const fill = color || theme.colors.primary;

  return (
    <TouchableOpacity
      style={[
        styles.pill,
        soft && styles.pillSoft,
        active &&
          (soft
            ? styles.pillSoftActive
            : { backgroundColor: fill, borderColor: fill }),
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      testID={testID}
    >
      {leading}
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          color && !active && { color },
          active && styles.textActive,
          active && { fontFamily: theme.text?.fontFamily?.semiBold },
          active && !soft && { color: c.onAccent },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// One line of pills that scrolls sideways — pills never wrap (owner 04.12).
//   options   [{ value, label, color? }] — or pass Pill children instead
//   value / onChange — the chosen option
//   bleed     inside a card row padded 16: scroll out to the card's edges
export function PillRow({
  options,
  value,
  onChange,
  soft,
  disabled,
  bleed = false,
  style,
  contentContainerStyle,
  testIDPrefix,
  children,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={[styles.row, bleed && styles.rowBleed, style]}
      contentContainerStyle={[
        styles.rowContent,
        bleed && styles.rowContentBleed,
        contentContainerStyle,
      ]}
    >
      {children ||
        options.map((option) => (
          <Pill
            key={String(option.value)}
            label={option.label}
            color={option.color}
            soft={soft}
            disabled={disabled}
            active={option.value === value}
            onPress={() => onChange(option.value)}
            testID={
              testIDPrefix ? `${testIDPrefix}-${option.value}` : undefined
            }
          />
        ))}
    </ScrollView>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    pill: {
      height: PILL_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.control,
      borderWidth: size.border,
      borderColor: "transparent",
      backgroundColor: c.inputSurface,
    },
    pillSoft: {
      backgroundColor: "transparent",
      borderColor: c.border,
    },
    pillSoftActive: {
      backgroundColor: c.inputSurface,
      borderColor: "transparent",
    },
    text: {
      flexShrink: 1,
      color: c.textPrimary,
      fontSize: 15,
      fontWeight: "500",
    },
    textActive: {
      fontWeight: "600",
    },
    row: { flexGrow: 0 },
    rowBleed: { marginHorizontal: -spacing.lg },
    rowContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    rowContentBleed: { paddingHorizontal: spacing.lg },
  });

export default PillRow;
