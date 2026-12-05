import { StyleSheet } from "react-native";
import {
  standardScreenContainer,
  standardScreenHeader,
} from "../../../styles/screenLayout";
import { onDark } from "../../../theme/colorUtils";

// Extracted from ChatProfileScreen.jsx — themed style factory (c = theme.content).
export const createStyles = (c) =>
  StyleSheet.create({
    container: {
      ...standardScreenContainer,
      backgroundColor: c.background,
    },
    header: {
      ...standardScreenHeader,
    },
    headerTitle: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 17,
      fontWeight: "600",
      textAlign: "center",
    },
    editButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: c.surface,
    },
    scroll: {
      flex: 1,
      width: "100%",
    },
    scrollContent: {
      paddingBottom: 150,
    },
    identity: {
      alignItems: "center",
      paddingVertical: 16,
      gap: 6,
    },
    avatar: {
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: onDark(c, c.inputSurface, "#D9D9D9"),
    },
    avatarFallback: {
      alignItems: "center",
      justifyContent: "center",
    },
    avatarInitials: {
      color: c.textPrimary,
      fontSize: 40,
      fontWeight: "700",
    },
    name: {
      marginTop: 8,
      color: c.textPrimary,
      fontSize: 22,
    },
    subtitle: {
      color: c.textMuted,
      fontSize: 15,
      fontWeight: "500",
    },
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.surface,
      borderRadius: 20,
      padding: 20,
    },
    field: {
      gap: 4,
    },
    fieldSpacing: {
      marginTop: 12,
    },
    fieldLabel: {
      color: c.textMuted,
      fontSize: 14,
      fontWeight: "500",
    },
    fieldValue: {
      color: c.textPrimary,
      fontSize: 17,
      fontWeight: "500",
    },
    photosBlock: {
      marginTop: 20,
      gap: 12,
    },
  });
