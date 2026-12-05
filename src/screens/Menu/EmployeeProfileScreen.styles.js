import { StyleSheet } from "react-native";

import { standardScreenContainer } from "../../styles/screenLayout";

// Extracted from EmployeeProfileScreen.jsx — themed style factory (c = theme.content).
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
    contentContent: {
      paddingBottom: 120,
      gap: 16,
    },
    heroCard: {
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 24,
      padding: 20,
      alignItems: "center",
      gap: 8,
    },
    avatar: {
      width: 96,
      height: 96,
      borderRadius: 999,
    },
    heroTitle: {
      color: c.textPrimary,
      fontSize: 22,
      fontWeight: "700",
      textAlign: "center",
    },
    heroSubtitle: {
      color: c.textMuted,
      fontSize: 15,
      textAlign: "center",
    },
    heroMeta: {
      color: c.textPrimary,
      fontSize: 14,
      textAlign: "center",
    },
    actionRow: {
      flexDirection: "row",
      gap: 8,
    },
    // Three in a row: a tighter side padding than the full-width button.
    actionButton: {
      flex: 1,
      paddingHorizontal: 8,
    },
    groupCard: {
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 24,
      overflow: "hidden",
    },
    infoRow: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 4,
    },
    groupRowDivider: {
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    infoLabel: {
      fontSize: 12,
      color: c.textMuted,
    },
    infoValue: {
      fontSize: 16,
      color: c.textPrimary,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 4,
    },
    sectionTitle: {
      color: c.textPrimary,
      fontSize: 18,
      fontWeight: "700",
    },
    sectionCount: {
      color: c.textMuted,
      fontSize: 13,
    },
    noteComposer: {
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 24,
      padding: 16,
      gap: 12,
    },
    noteInput: {
      minHeight: 96,
      color: c.textPrimary,
      fontSize: 15,
      textAlignVertical: "top",
    },
    noteSendButton: {
      alignSelf: "flex-end",
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.accent,
    },
    noteCard: {
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 24,
      padding: 16,
      gap: 10,
    },
    noteHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 12,
    },
    noteMeta: {
      flex: 1,
      gap: 2,
    },
    noteAuthor: {
      color: c.textPrimary,
      fontSize: 15,
      fontWeight: "700",
    },
    noteSubtitle: {
      color: c.textMuted,
      fontSize: 12,
    },
    noteText: {
      color: c.textPrimary,
      fontSize: 15,
      lineHeight: 21,
    },
    emptyState: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
    },
  });
