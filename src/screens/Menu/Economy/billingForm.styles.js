import { StyleSheet } from "react-native";

import { onDark } from "../../../theme/colorUtils";
import { radius, size } from "../../../theme/tokens";
import { layout } from "../../../theme/spacing";

/* Finance forms — pixel-matched to Figma "new invoice" / "new offer". */
const PLACEHOLDER = "#9AA6B2";

// The placeholder ink, readable on the dark theme too.
export const placeholderInk = (c) => onDark(c, c.placeholder, PLACEHOLDER);

export const createStyles = (c) => {
  const PAGE = c.background;
  const CARD = c.surface;
  const INK = c.textPrimary;
  const MUTED = c.textMuted;
  const INPUT_BG = c.inputSurface;
  const PRIMARY = c.accent;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: PAGE },

    scroll: {
      paddingHorizontal: layout.formGutter,
      paddingTop: layout.headerToContent,
      // Clears the BottomBar every form has.
      paddingBottom: layout.listBottom,
      gap: 24,
    },
    // The editor's wrapper already spaces its children — drop the title's own
    // bottom margin so heading→card is the same 12 as everywhere.
    sectionTitleFlush: { marginBottom: 0 },

    /* Label + field block (Figma: 8px gap between label and field) */
    field: { gap: 8 },
    label: { fontSize: 15, fontWeight: "500", color: INK },

    /* Pill field (h44, r71, white) */
    input: {
      backgroundColor: CARD,
      borderRadius: radius.control,
      paddingHorizontal: 16,
      height: 44,
      fontSize: 15,
      fontWeight: "500",
      color: INK,
    },

    /* Line-items card (r20 white, pad15) — one card per row */
    row: {
      backgroundColor: CARD,
      borderRadius: radius.card,
      padding: 16,
      gap: 16,
    },
    rowBlock: { gap: 8 },
    rowLabelLine: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    rowDescField: {
      backgroundColor: INPUT_BG,
      borderRadius: radius.control,
      paddingHorizontal: 16,
      minHeight: size.control,
      paddingTop: 14,
      paddingBottom: 14,
      justifyContent: "center",
      fontSize: 15,
      fontWeight: "500",
      color: INK,
      textAlignVertical: "center",
    },
    rowDelete: { padding: 2 },
    rowGrid: { flexDirection: "row", gap: 15 },
    cell: { flex: 1, gap: 8 },
    cellLabel: { fontSize: 13, fontWeight: "500", color: INK },
    cellInput: {
      backgroundColor: INPUT_BG,
      borderRadius: radius.control,
      paddingHorizontal: 16,
      height: size.control,
      fontSize: 15,
      fontWeight: "500",
      color: INK,
      textAlign: "right",
    },
    cellInputLeft: { textAlign: "right" },
    rowAmount: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    rowAmountLabel: { fontSize: 13, fontWeight: "500", color: INK },
    rowAmountValue: { fontSize: 17, fontWeight: "600", color: INK },

    /* Add row — pill, white, blue border + blue label */
    addRow: {
      height: size.control,
      borderRadius: radius.control,
      borderWidth: size.border,
      borderColor: c.border,
      backgroundColor: "transparent",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    addRowText: { color: INK, fontWeight: "600", fontSize: 15 },

    /* Totals card (r20 white) */
    totals: {
      backgroundColor: CARD,
      borderRadius: radius.card,
      padding: 16,
      gap: 8,
    },
    totalLine: { flexDirection: "row", justifyContent: "space-between" },
    totalLabel: { fontSize: 15, fontWeight: "500", color: INK },
    totalValue: { fontSize: 15, fontWeight: "600", color: INK },
    totalValueNeg: { color: "#04B251" },
    grandLine: {
      marginTop: 7,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    grandLabel: { fontSize: 17, fontWeight: "600", color: INK },
    grandValue: { fontSize: 17, fontWeight: "600", color: INK },

    /* Bottom action bar (white "Down" frame with two pills) */
    actions: {
      flexDirection: "row",
      gap: 12,
      paddingHorizontal: layout.formGutter,
      paddingTop: 12,
      paddingBottom: 30,
      backgroundColor: CARD,
    },
    btn: {
      flex: 1,
      height: 52,
      borderRadius: radius.control,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    btnPrimary: { backgroundColor: PRIMARY },
    // Figma shows a white pill on the white bar; a hairline keeps it visible.
    btnGhost: { backgroundColor: CARD, borderWidth: 1, borderColor: "#ECECEC" },
    btnText: { fontSize: 15, fontWeight: "500" },
    btnTextPrimary: { color: "#FFFFFF" },
    btnTextGhost: { color: INK },
    btnDisabled: { opacity: 0.5 },

    /* two-column row (client picker) */
    two: { flexDirection: "row", gap: 11 },
    half: { flex: 1 },

    /* article button + discount/VAT cells on an invoice row */
    articleBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 8,
    },
    articleBtnText: {
      flex: 1,
      fontSize: 14,
      fontWeight: "500",
      color: PRIMARY,
    },
    articlePicked: { flex: 1 },
    articlePickedName: { fontSize: 15, fontWeight: "600", color: INK },
    articlePickedMeta: {
      fontSize: 13,
      fontWeight: "500",
      color: MUTED,
      marginTop: 1,
    },
  });
};
