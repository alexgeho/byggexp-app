import { StyleSheet } from "react-native";

import { layout } from "../../../theme/spacing";
import {
  standardScreenContainer,
  standardScreenHeader,
} from "../../../styles/screenLayout";
import { onDark } from "../../../theme/colorUtils";

// Extracted from TaskScreen.jsx — themed style factory (c = theme.content).
export const createStyles = (c) =>
  StyleSheet.create({
    container: {
      ...standardScreenContainer,
      backgroundColor: c.background,
      alignItems: "center",
      paddingBottom: 24,
    },
    header: {
      ...standardScreenHeader,
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: 17,
      fontWeight: "600",
      flex: 1,
      textAlign: "center",
      fontFamily: "DMSans-SemiBold",
    },
    placeholder: {
      width: 44,
      height: 44,
    },
    tabContainer: {
      width: "100%",
      // Equal air above and below — both sides come from the one scale.
      marginBottom: layout.betweenCards,
    },
    scrollContainer: {
      flex: 1,
      width: "100%",
    },
    scrollContent: {
      width: "100%",
      paddingBottom: 140,
    },
    groupCard: {
      backgroundColor: c.surfaceMuted,
      borderRadius: 24,
      overflow: "hidden",
      marginBottom: 12,
      borderWidth: 1,
      borderColor: c.surface,
    },
    groupRow: {
      minHeight: 60,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: onDark(c, c.divider, "#e9e9e9"),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    groupRowLast: {
      borderBottomWidth: 0,
    },
    rowTextContainer: {
      flex: 1,
    },
    rowLabel: {
      color: c.textMuted,
      fontSize: 12,
      marginBottom: 2,
    },
    // The edit tab's inputs sit exactly where the read-only values used to,
    // so switching between reading and editing doesn't move the page around.
    rowInput: {
      padding: 0,
      margin: 0,
    },
    rowValueLine: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    rowValue: {
      color: c.textPrimary,
      fontSize: 16,
    },
    // The shared Badge, kept to its own width under the label.
    statusBadge: { alignSelf: "flex-start" },
    multilineValue: {
      lineHeight: 22,
    },
    dateChips: {
      flexDirection: "row",
      gap: 8,
    },
    scheduleRowContent: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    scheduleLabel: {
      color: c.textPrimary,
      fontSize: 16,
    },
    dateChip: {
      backgroundColor: "#7676801F",
      paddingHorizontal: 12,
      height: 34,
      borderRadius: 17,
      justifyContent: "center",
    },
    dateChipText: {
      color: c.textPrimary,
      fontSize: 14,
    },
    // Document cards (DocumentListItem) sit 12 apart, like every list.
    listCard: {
      marginBottom: layout.betweenCards,
    },
    emptyState: {
      width: "100%",
      backgroundColor: c.surfaceMuted,
      borderRadius: 16,
      padding: 20,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: c.surface,
    },
    emptyStateTitle: {
      color: c.textPrimary,
      fontSize: 18,
      marginBottom: 6,
    },
    emptyStateText: {
      color: c.textMuted,
    },
  });
