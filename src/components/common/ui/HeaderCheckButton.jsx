import React from "react";
import { TouchableOpacity, ActivityIndicator, StyleSheet } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { radius } from "../../../theme/tokens";
import { useTheme } from "../../../theme/ThemeContext";

// THE save of every form (owner 05.12): the round ✓ top-right in the header
// (ScreenHeader `onSave`). No bottom «Spara» buttons, no text «Spara», no ✓
// in the big bottom button. Theme primary blue, white check 24.
export const HeaderCheckButton = ({
  onPress,
  loading = false,
  disabled = false,
  accessibilityLabel,
}) => {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      style={[
        styles.button,
        { backgroundColor: theme.colors.primary },
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={theme.content.onAccent} size="small" />
      ) : (
        <Icon name="check" size={24} color={theme.content.onAccent} />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: {
    opacity: 0.6,
  },
});

export default HeaderCheckButton;
