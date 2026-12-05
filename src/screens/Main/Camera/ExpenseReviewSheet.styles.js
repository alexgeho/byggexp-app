import { StyleSheet } from "react-native";
import { radius, size } from "../../../theme/tokens";

import { onDark } from "../../../theme/colorUtils";

// Extracted from ExpenseReviewSheet.jsx. It was a fixed white sheet with navy
// text, so on the dark theme a scanned receipt opened a full light panel over
// the dark camera screen.
export const createStyles = (c, primary) =>
  StyleSheet.create({
    preview: {
      width: "100%",
      height: 220,
      borderRadius: 14,
      backgroundColor: onDark(c, c.surfaceMuted, "#EEE"),
      marginBottom: 14,
    },
    pdfPreview: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      height: 48,
      borderRadius: 14,
      backgroundColor: onDark(c, c.surfaceMuted, "#EEE"),
      marginBottom: 14,
    },
    pdfName: {
      flex: 1,
      fontSize: 15,
      color: onDark(c, c.textPrimary, "#052D50"),
    },
    labelRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
    },
    // Placement only — the look is ui/Pill.
    currencyChip: {
      marginBottom: 6,
    },
    label: {
      color: onDark(c, c.textSecondary, "#5F7588"),
      fontSize: 13,
      marginBottom: 6,
      marginTop: 10,
    },
    input: {
      borderWidth: 1,
      borderColor: onDark(c, c.border, "#D8E0E8"),
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: onDark(c, c.textPrimary, "#052D50"),
    },
    row: { flexDirection: "row", gap: 12 },
    col: { flex: 1 },
    projectFixed: {
      backgroundColor: onDark(c, c.surfaceMuted, "#F1F5F9"),
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    projectFixedText: {
      color: onDark(c, c.textPrimary, "#052D50"),
      fontSize: 15,
      fontWeight: "600",
    },
    hint: { color: onDark(c, c.textMuted, "#94A3B8"), fontSize: 13 },
    error: { color: onDark(c, c.danger, "#DC2626"), marginTop: 12 },
    actions: { flexDirection: "row", gap: 12 },
    cancelBtn: {
      flex: 1,
      height: size.control,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: onDark(c, c.border, "#D8E0E8"),
      alignItems: "center",
      justifyContent: "center",
    },
    cancelText: {
      color: onDark(c, c.textSecondary, "#5F7588"),
      fontSize: 15,
      fontWeight: "600",
    },
    saveBtn: {
      flex: 2,
      height: size.control,
      borderRadius: radius.control,
      backgroundColor: primary,
      alignItems: "center",
      justifyContent: "center",
    },
    saveText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  });
