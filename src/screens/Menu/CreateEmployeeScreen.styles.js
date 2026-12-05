import { StyleSheet } from "react-native";
import { standardScreenContainer } from "../../styles/screenLayout";
import { onDark } from "../../theme/colorUtils";

// Extracted from CreateEmployeeScreen.jsx — themed style factory (c = theme.content).
export const createStyles = (c) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: c.background,
    },
    pageContainer: {
      ...standardScreenContainer,
      backgroundColor: c.background,
      paddingBottom: 0,
    },
    contentScroll: {
      flex: 1,
      width: "100%",
    },
    contentScrollContent: {
      paddingBottom: 140,
      gap: 24,
    },
    formError: {
      color: "#c62828",
      fontSize: 14,
      marginBottom: 8,
      paddingHorizontal: 8,
    },
    inlineLoadingState: {
      paddingVertical: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    accessDeniedContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    accessDeniedText: {
      fontSize: 18,
      fontWeight: "600",
      color: onDark(c, c.textPrimary, "#151515"),
    },
  });
