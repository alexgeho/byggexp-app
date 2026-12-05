import { StyleSheet } from "react-native";

/* Finance list — pixel-matched to Figma "offers" / "invoices". */
const F_MED = "DMSans-Medium";

// A document status's colour: grey while it is a draft, blue once sent, green
// paid/accepted, red overdue/rejected. The amount on a card and the status
// pill above the list share it.
export const statusToneColors = (c) => ({
  draft: c.textMuted,
  sent: "#0C77FD",
  ok: "#04B251",
  bad: "#E5484D",
});

export const createStyles = (c) => {
  const CARD = c.surface;
  const INK = c.textPrimary;
  const MUTED = c.textMuted;
  const tone = statusToneColors(c);

  return StyleSheet.create({
    card: {
      backgroundColor: CARD,
      borderRadius: 20,
      padding: 20,
      // The ⋮ column is reserved on the right, so the badge and the amount
      // end where it begins instead of crowding it.
      paddingRight: 20 + 36,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "stretch",
    },
    cardInfo: { flex: 1, gap: 10 },
    // One line of the card: label on the left, value pushed to the right.
    cardLine: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      gap: 10,
    },
    cardNo: { fontSize: 13, fontFamily: F_MED, color: MUTED },
    cardCustomer: {
      fontSize: 14,
      fontFamily: F_MED,
      color: INK,
      flexShrink: 1,
      textAlign: "right",
    },
    cardMeta: { flexShrink: 1, fontSize: 13, fontFamily: F_MED, color: MUTED },
    // The status speaks through the amount's colour instead of a badge.
    amount_draft: { color: tone.draft },
    amount_sent: { color: tone.sent },
    amount_ok: { color: tone.ok },
    amount_bad: { color: tone.bad },
    cardAmount: { fontSize: 17, fontFamily: F_MED, color: INK },

    // 48×48 target in the corner — the size Material asks for, and the place
    // it asks for. The right column is padded so nothing sits under it.
    cardMore: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      width: 44,
      alignItems: "center",
      justifyContent: "center",
    },
  });
};
