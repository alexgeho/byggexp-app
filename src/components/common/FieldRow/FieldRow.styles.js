import { StyleSheet } from "react-native";
import { onDark } from "../../../theme/colorUtils";
import { radius } from "../../../theme/tokens";

// Shared styling for the grouped "info field row" — extracted 1:1 from the
// Redigera anställd (edit employee) form, the design source of truth. Every
// user-facing card of icon+label+value rows should use these so the look never
// diverges between screens (edit vs profile vs …).
// Field type pair of Create project (the reference form): a 12 regular label
// 4 above a 14 value. Screens with their own row markup spread these so every
// form reads the same. A row with no label above keeps the 16 line.
export const fieldLabelType = (c) => ({
  fontSize: 12,
  lineHeight: 14,
  fontWeight: "400",
  color: c.textPrimary,
  marginBottom: 2,
});
export const fieldValueUnderLabelType = { fontSize: 14, lineHeight: 18 };

export function createStyles(c) {
  return StyleSheet.create({
    card: {
      width: "100%",
      backgroundColor: c.surface,
      borderRadius: radius.card,
      overflow: "hidden",
    },
    // padding for the static/input row body
    rowPad: {
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    // Floating-label input: same minimum height as a tap row, content centred,
    // so empty and filled rows line up with select rows.
    // 62 = 12 pad + 16 label + 2 gap + 20 value + 12 pad: an empty row is as
    // tall as a filled one, so the label moving up never makes the row jump.
    floatingRow: {
      minHeight: 62,
      justifyContent: "center",
    },
    // tappable row (chevron). Same vertical padding as the input row (rowPad)
    // so select/readonly rows are the exact same height as text-field rows —
    // the bottom card must not look shorter than the top one.
    tapRow: {
      minHeight: 56,
      paddingHorizontal: 16,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    rowContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    iconBadge: {
      width: 24,
      height: 24,
      borderRadius: 5,
      alignItems: "center",
      justifyContent: "center",
    },
    body: {
      flex: 1,
      gap: 2,
    },
    bodyCustom: {
      gap: 8,
    },
    label: fieldLabelType(c),
    valueUnderLabel: fieldValueUnderLabelType,
    input: {
      fontSize: 16,
      color: c.textPrimary,
      paddingVertical: 0,
    },
    // Single-line only: RN iOS hides a multiline placeholder with lineHeight.
    inputLine: {
      lineHeight: 20,
    },
    // Owner 09.12: a text field starts one standard line high and grows with
    // what is typed — never a big empty box up front.
    inputMultiline: {
      minHeight: 20,
    },
    value: {
      fontSize: 16,
      lineHeight: 20,
      color: c.textPrimary,
    },
    hint: {
      fontSize: 14,
      lineHeight: 18,
      color: onDark(c, c.placeholder, "rgba(5, 45, 80, 0.35)"),
    },
    switch: {
      marginLeft: 12,
    },
    placeholderFloating: {
      color: c.placeholder,
    },
    placeholder: {
      color: onDark(c, c.placeholder, "rgba(5, 45, 80, 0.35)"),
    },
    // hairline divider, inset past the icon (24 badge + 12 gap + 16 pad = 52)
    sepIcon: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.divider,
      marginLeft: 52,
    },
    // hairline divider inset to the label when there is no icon
    sepPlain: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.divider,
      marginLeft: 16,
    },
  });
}
