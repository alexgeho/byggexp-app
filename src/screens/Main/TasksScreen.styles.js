import { StyleSheet } from "react-native";

// Extracted from TasksScreen.jsx — themed style factory (c = theme.content).
export const createStyles = (c) =>
  StyleSheet.create({
    searchContainer: {
      width: "100%",
    },
    // Tap anywhere on it to fold the group: chevron, name, count.
    projectGroupHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    projectTitle: {
      color: c.textPrimary,
      fontSize: 17,
      flex: 1,
      marginRight: 12,
    },
    projectCount: {
      color: c.textMuted,
      fontSize: 14,
    },
  });
