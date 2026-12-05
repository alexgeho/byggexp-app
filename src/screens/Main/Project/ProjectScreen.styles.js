import { StyleSheet } from "react-native";

// Extracted from ProjectScreen.jsx — themed style factory (c = theme.content).
export const createStyles = (c) =>
  StyleSheet.create({
    screenExtra: {
      justifyContent: "space-between",
      alignItems: "center",
    },
    tabLoading: {
      paddingVertical: 40,
      alignItems: "center",
    },

    // Economy tab
    ecoCardPad: {
      marginBottom: 16,
    },
    // Left-align the section headers with the card's rows (drop the default indent).
    ecoSectionTitle: {
      marginLeft: 0,
    },
    ecoRateRow: {
      flexDirection: "row",
      gap: 12,
    },
    ecoRateFoot: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 14,
    },
    ecoMutedText: {
      fontSize: 13,
      color: c.textMuted,
      flex: 1,
    },
    ecoStrong: {
      color: c.textPrimary,
      fontWeight: "700",
    },

    // Full-screen photo preview
    scrollContainer: {
      flex: 1,
      width: "100%",
    },
    scrollContent: {
      paddingBottom: 120,
      width: "100%",
      gap: 12,
    },
    arrowIcon: {
      width: 16,
      height: 26,
      marginRight: 12,
    },
  });
