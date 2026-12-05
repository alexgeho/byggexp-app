import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";

// THE loading state of the app (owner 05.12: one component per kind): a large
// spinner in the theme accent, centred in the space it is given. It goes
// INSIDE the screen — the header and the bottom bar stay while loading.
// `inline` = small spinner without the flex fill (inside a card/row).
export function Loader({ inline = false, style, testID }) {
  const { theme } = useTheme();
  if (inline) {
    return (
      <ActivityIndicator
        color={theme.colors.primary}
        style={style}
        testID={testID}
      />
    );
  }
  return (
    <View style={[styles.fill, style]} testID={testID}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default Loader;
