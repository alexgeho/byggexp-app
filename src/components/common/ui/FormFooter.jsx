import React from "react";
import { View, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../../theme/ThemeContext";
import { layout } from "../../../theme/spacing";

// The action row(s) of a form. Children are 1–2 <Button>s (ui/Button); each
// gets an equal share of the width.
// Saving is NOT here: a form saves with the round ✓ in its header (owner
// 05.12). This holds only other actions (Skapa & skicka, Ta bort · Kopiera ·
// Flytta).
// `inline`: the row sits at the end of the form's scroll, above the BottomBar
// every form has. Without it, a bar pinned to the bottom (Bokning only — owner
// 17.11, the screen has no BottomBar).
// `top`: more actions on a row of their own above the main one (delete · copy
// · move), so the main button keeps the full width.
// `safeBottom`: add the home-indicator inset (off when the screen's
// SafeAreaView already pads the bottom).
export function FormFooter({
  children,
  top = null,
  safeBottom = true,
  inline = false,
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={
        inline
          ? styles.inline
          : [
              styles.bar,
              {
                backgroundColor: theme.content.surface,
                borderTopColor: theme.content.divider,
                paddingBottom:
                  (safeBottom ? insets.bottom : 0) + layout.betweenCards,
              },
            ]
      }
    >
      {top ? (
        <View style={styles.row}>
          {React.Children.map(top, (child) =>
            child ? <View style={styles.slot}>{child}</View> : null,
          )}
        </View>
      ) : null}
      <View style={styles.row}>
        {React.Children.map(children, (child) =>
          child ? <View style={styles.slot}>{child}</View> : null,
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: layout.betweenCards,
    paddingHorizontal: layout.formGutter,
    paddingTop: layout.betweenCards,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inline: { gap: layout.betweenCards },
  row: { flexDirection: "row", gap: layout.betweenCards },
  slot: { flex: 1 },
});

export default FormFooter;
