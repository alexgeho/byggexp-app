import { StyleSheet } from "react-native";

// Extracted from ChatListScreen.jsx — themed style factory (c = theme.content).
export const createStyles = (c) =>
  StyleSheet.create({
    searchButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.surface,
    },
    searchContainer: {
      width: "100%",
      marginBottom: 12,
    },
    scrollContainer: {
      flex: 1,
      width: "100%",
    },
    listContent: {
      paddingBottom: 190,
      // Card spacing (10px, Figma) comes from PersonListItem's marginBottom;
      // no extra gap here or the rows would be 20px apart.
    },
    // Group-selection bottom bar
    selectionBar: {
      position: "absolute",
      left: 16,
      right: 16,
      bottom: 34,
      flexDirection: "row",
      gap: 12,
    },
    selectionButton: {
      flex: 1,
    },
    // The bar floats over the list: the outline button needs a solid fill.
    selectionCancel: {
      backgroundColor: c.surface,
    },
  });
