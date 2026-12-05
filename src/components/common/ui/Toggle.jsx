import React from "react";
import { Switch } from "react-native";
import { useTheme } from "../../../theme/ThemeContext";
import { onDark } from "../../../theme/colorUtils";

// THE on/off switch of the app (owner 05.12: one component per kind) — form
// rows (FieldRow toggle), notification settings, task reminders, "use the
// address as the name". One look: iOS green when on, the same grey track when
// off, white knob, in light and dark.
export const TOGGLE_ON = "#34C759";

export function Toggle({ value, onValueChange, disabled, style, testID }) {
  const { theme } = useTheme();
  const off = onDark(theme.content, theme.content.divider, "#D9E3EC");
  return (
    <Switch
      value={Boolean(value)}
      onValueChange={onValueChange}
      disabled={disabled}
      trackColor={{ false: off, true: TOGGLE_ON }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={off}
      style={style}
      testID={testID}
    />
  );
}

export default Toggle;
