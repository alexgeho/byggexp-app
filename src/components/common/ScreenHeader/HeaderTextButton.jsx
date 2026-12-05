import React from "react";
import { TouchableOpacity, Text, StyleSheet } from "react-native";
import { useTheme } from "../../../theme/ThemeContext";
import { onDark } from "../../../theme/colorUtils";
import { size } from "../../../theme/tokens";

// THE text button in a screen header (top right): «Mina pass», «Mina resor»,
// «Skanna», «Exportera»… One look for all of them (owner 05.12): an outlined
// pill 44 high, blue text — never filled, so the screen's one solid blue
// stays its main action. `active` — the toggled-on state (blue ring + tint).
export function HeaderTextButton({
  title,
  onPress,
  active,
  icon = null,
  disabled = false,
  testID,
  accessibilityLabel,
}) {
  const { theme } = useTheme();
  const c = theme.content;
  const accent = theme.colors.primary;
  return (
    <TouchableOpacity
      style={[
        styles.button,
        { borderColor: c.border, backgroundColor: c.surface },
        active && {
          borderColor: accent,
          backgroundColor: onDark(c, c.accentSoft, "#E8F1FB"),
        },
        disabled && styles.disabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={
        typeof active === "boolean" ? { selected: active, disabled } : undefined
      }
      testID={testID}
    >
      {icon}
      <Text
        style={[
          styles.text,
          {
            color: active ? accent : onDark(c, c.textPrimary, accent),
            fontFamily: theme.text?.fontFamily?.semiBold,
          },
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    height: size.headerButton,
    minWidth: 72,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: size.border,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontSize: 15,
    fontWeight: "600",
  },
  disabled: { opacity: 0.6 },
});

export default HeaderTextButton;
