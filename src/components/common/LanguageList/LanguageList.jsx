import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTheme } from "../../../theme/ThemeContext";
import { radius } from "../../../theme/tokens";
import { SUPPORTED_LANGUAGES } from "../../../i18n";

// THE language list of the app (owner 05.12: one component per kind) — the
// «Språk» screen (the app's own language) and the employee form (the language
// an invited person gets). One card, one row per language, a blue check on the
// chosen one. `options` defaults to every language of the app.
export function LanguageList({
  value,
  onSelect,
  options = SUPPORTED_LANGUAGES,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);

  return (
    <View style={styles.card}>
      {options.map((language, index) => {
        const isActive = value === language.code;
        return (
          <TouchableOpacity
            key={language.code}
            style={[
              styles.row,
              index !== options.length - 1 && styles.rowDivider,
            ]}
            onPress={() => onSelect(language.code)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            testID={`language-${language.code}`}
          >
            <Text
              style={[
                styles.label,
                { fontFamily: theme.text.fontFamily.medium },
              ]}
            >
              {language.label}
            </Text>
            {isActive ? (
              <Icon name="check" size={18} color={theme.colors.primary} />
            ) : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.surface,
      borderRadius: radius.card,
      overflow: "hidden",
    },
    row: {
      minHeight: 56,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    rowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.divider,
    },
    label: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 16,
    },
  });

export default LanguageList;
