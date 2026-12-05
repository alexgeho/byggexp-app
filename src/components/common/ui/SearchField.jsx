import React, { forwardRef, useMemo } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";

import { useTheme } from "../../../theme/ThemeContext";
import { radius, size, spacing, fontSize } from "../../../theme/tokens";

// THE search field of the app (owner 05.12: one component per kind) — lists
// («Mina order»), pickers (PickerList), chats, camera, articles, the map
// address search. One look everywhere: 48 high (size.control), grey
// inputSurface, pill radius, text 16, magnifier on the RIGHT, muted.
// `style` is placement only (margins) — never the look.
export const SearchField = forwardRef(function SearchField(
  { value, onChangeText, placeholder, autoFocus, style, testID, ...rest },
  ref,
) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  return (
    <View style={[styles.wrap, style]}>
      <TextInput
        ref={ref}
        style={[styles.input, { fontFamily: theme.text.fontFamily.regular }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.content.placeholder}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        testID={testID}
        {...rest}
      />
      <Icon
        name="search"
        size={18}
        color={theme.content.textMuted}
        pointerEvents="none"
      />
    </View>
  );
});

const createStyles = (c) =>
  StyleSheet.create({
    wrap: {
      width: "100%",
      height: size.control,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.inputSurface,
      borderRadius: radius.control,
      paddingLeft: spacing.lg,
      paddingRight: spacing.lg,
      gap: spacing.md,
    },
    input: {
      flex: 1,
      height: "100%",
      paddingVertical: 0,
      fontSize: fontSize.subhead,
      color: c.textPrimary,
    },
  });

export default SearchField;
