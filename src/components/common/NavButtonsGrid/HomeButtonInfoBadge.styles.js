import { StyleSheet } from "react-native";

// Base colour per variant; the fill is that colour at `fillAlpha` (the theme
// decides how strong — Figma's colourful home paints these at 60%, the calmer
// themes at 20%).
// The left edge is the same white line on every badge (owner 08.12: the
// green and orange ones showed no edge — a coloured 1px line vanished into
// its own fill). The colour lives in the fill only.
const BADGE_VARIANTS = {
  live: { color: "4, 178, 81", borderLeftColor: "#FFFFFF" },
  notAtWork: { color: "252, 29, 44", borderLeftColor: "#FFFFFF" },
  shift: { color: "7, 133, 244", borderLeftColor: "#FFFFFF" },
  deadline: { color: "255, 149, 0", borderLeftColor: "#FFFFFF" },
  overdue: { color: "252, 29, 44", borderLeftColor: "#FFFFFF" },
};

export function createStyles(variant, fillAlpha = 0.2, textColor = "#FFFFFF") {
  const variantColors = BADGE_VARIANTS[variant] || BADGE_VARIANTS.shift;
  const colors = {
    backgroundColor: `rgba(${variantColors.color}, ${fillAlpha})`,
    borderLeftColor: variantColors.borderLeftColor,
  };

  return StyleSheet.create({
    badge: {
      backgroundColor: colors.backgroundColor,
      borderLeftWidth: 1,
      borderLeftColor: colors.borderLeftColor,
      borderRadius: 6,
      paddingVertical: 1,
      paddingHorizontal: 6,
    },
    text: {
      // The card's own label colour, not a fixed white: on a light card the
      // fill is a pale wash and white text disappeared into it.
      color: textColor,
      fontSize: 12,
      lineHeight: 16,
    },
  });
}
