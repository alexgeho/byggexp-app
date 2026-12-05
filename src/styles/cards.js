import { useMemo } from "react";
import { StyleSheet } from "react-native";

import { useTheme } from "../theme/ThemeContext";
import { lightContent, radius } from "../theme/tokens";
import { lightColors } from "../theme/colors";
import { hexToRgba } from "../theme/colorUtils";

// The shared entity card: projects, employees, tasks, tools, chats, documents.
// It used to be one fixed light stylesheet, so on the dark theme every status
// badge kept its pale light tint and the meta line stayed slate — a light card
// painted onto a near-black page.
//
// The light values below are written out literally, exactly as they were, so
// the light themes render what they rendered before (the accent now from the
// theme); only the dark theme takes the token side of each pair.
const pair = (dark, darkFg, darkBg, lightFg, lightBg) => ({
  color: dark ? darkFg : lightFg,
  backgroundColor: dark ? darkBg : lightBg,
});

// `primary` = theme.colors.primary: the accent (selected frame, line 2, the
// open/occupied badges) follows the active theme on light palettes.
const createCardStyles = (c = lightContent, primary = lightColors.primary) => {
  const dark = c.scheme === "dark";
  const primarySoft = hexToRgba(primary, 0.1);
  return StyleSheet.create({
    card: {
      backgroundColor: dark ? c.card : "#FFFFFF",
      width: "100%",
      padding: 20,
      borderRadius: radius.card,
      gap: 8,
      borderWidth: 1,
      // Every entity card shares this one style: on light the border is white,
      // so the card reads as a clean white surface; on dark it is the hairline
      // that separates the card from the page (Figma: white @ 20%).
      borderColor: dark ? c.border : "#FFFFFF",
    },

    cardSelected: {
      borderColor: dark ? c.accent : primary,
    },

    cardHeader: {
      width: "100%",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 8,
    },

    cardTitle: {
      color: dark ? c.textPrimary : "#052D50",
      flex: 1,
      flexShrink: 1,
      fontSize: 17,
      fontWeight: "500",
    },

    cardPrimaryText: {
      color: dark ? c.accent : primary,
    },

    cardSecondaryText: {
      color: dark ? c.textMuted : "#698196",
    },

    // Status colour pairs ({ color, backgroundColor }) for ui/Badge — the
    // one badge component; its shape lives there, not here.
    cardBadgeOpen: pair(dark, c.accent, c.accentSoft, primary, primarySoft),
    cardBadgeOverdue: pair(
      dark,
      c.danger,
      c.dangerSoft,
      "#FF3B30",
      "#FF3B301F",
    ),
    cardBadgeCompleted: pair(
      dark,
      c.success,
      c.successSoft,
      "#248A3D",
      "#34C75924",
    ),
    cardBadgeWarning: pair(
      dark,
      c.warning,
      c.warningSoft,
      "#C77700",
      "#FF95001F",
    ),
    cardBadgeAvailable: pair(
      dark,
      c.success,
      c.successSoft,
      "#248A3D",
      "#34C75924",
    ),
    cardBadgeBroken: pair(dark, c.danger, c.dangerSoft, "#FF3B30", "#FF3B301F"),
    cardBadgeInRepair: pair(
      dark,
      c.warning,
      c.warningSoft,
      "#C77700",
      "#FF95001F",
    ),
    cardBadgeOccupied: pair(dark, c.accent, c.accentSoft, primary, primarySoft),
    cardBadgeNeutral: pair(
      dark,
      c.textSecondary,
      c.statusOffDutySoft,
      "#698196",
      "#69819624",
    ),
    cardBadgeAtWork: pair(
      dark,
      c.statusAtWork,
      c.statusAtWorkSoft,
      "#338600",
      "rgba(51, 134, 0, 0.1)",
    ),
    cardBadgeAbsent: pair(
      dark,
      c.statusNotAtWork,
      c.statusNotAtWorkSoft,
      "#FF0000",
      "rgba(255, 0, 0, 0.1)",
    ),
  });
};

// The themed card styles. Every screen that draws an entity card asks for these
// instead of importing a fixed stylesheet.
export const useCardStyles = () => {
  const { theme } = useTheme();
  return useMemo(
    () => createCardStyles(theme.content, theme.colors.primary),
    [theme.content, theme.colors.primary],
  );
};

// Light fallback, kept so a non-component module can still reach the shapes.
export const cardStyles = createCardStyles(lightContent);
