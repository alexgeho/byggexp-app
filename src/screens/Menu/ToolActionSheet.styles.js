import { StyleSheet } from "react-native";

import { onDark } from "../../theme/colorUtils";

// Extracted from ToolActionSheet.jsx. The sheet used to be a fixed white card
// with navy text, which slammed up over the dark tools/scanner screen; it takes
// the theme now.
export const createStyles = (c) =>
  StyleSheet.create({
    info: { gap: 8 },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    holder: {
      color: onDark(c, c.textSecondary, "#5F7588"),
      fontSize: 14,
      fontWeight: "600",
    },
    location: {
      color: onDark(c, c.textSecondary, "#5F7588"),
      fontSize: 14,
    },
    qr: {
      color: onDark(c, c.textMuted, "#94A3B8"),
      fontSize: 13,
      fontFamily: "Courier",
    },
    actions: { flexDirection: "row", gap: 12 },
    primaryBtn: { flex: 2 },
    secondaryBtn: { flex: 1 },
    historyBox: { maxHeight: 200 },
    historyEmpty: { color: onDark(c, c.textMuted, "#94A3B8"), fontSize: 14 },
    historyItem: {
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: onDark(c, c.divider, "#e9e9e9"),
    },
    historyType: {
      color: onDark(c, c.textPrimary, "#052D50"),
      fontSize: 14,
      fontWeight: "600",
    },
    historyDate: {
      color: onDark(c, c.textMuted, "#94A3B8"),
      fontSize: 12,
      marginTop: 2,
    },
  });
