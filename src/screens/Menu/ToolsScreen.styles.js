import { StyleSheet } from "react-native";

// Extracted from ToolsScreen.jsx — themed style factory (c = theme.content).
export const createStyles = (c) =>
  StyleSheet.create({
    searchContainer: {
      // No margin of its own: the list already leaves one gap under the
      // controls, and a second one here made the space above the first card
      // twice the gap between two cards.
      width: "100%",
    },
  });
