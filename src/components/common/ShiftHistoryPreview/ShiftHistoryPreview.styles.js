import { StyleSheet } from "react-native";

import { layout } from "../../../theme/spacing";

export function createStyles(theme, colorMode = "dark") {
  const isLightMode = colorMode === "light";
  // Only the pure black theme wants a solid dark card; other coloured themes
  // (blue/green/orange/…) keep the translucent frosted card over their gradient.
  const isBlack = Boolean(theme.colors.cardGlow);
  const themedTextColor = theme.colors.homeButtonText;
  const primaryTextColor = isLightMode
    ? theme.colors.text
    : themedTextColor || "#FFFFFF";
  const headerTextColor = isLightMode ? theme.colors.text : "#FFFFFF";
  const secondaryTextColor = isLightMode
    ? `${theme.colors.text}B3`
    : themedTextColor || "rgba(255,255,255,0.72)";
  const cardBackgroundColor = isLightMode
    ? "#FFFFFF"
    : isBlack
      ? "#232323"
      : "rgba(255,255,255,0.3)";
  const cardBorderColor = isLightMode
    ? `${theme.colors.primary}33`
    : isBlack
      ? "transparent"
      : "rgba(255,255,255,0.2)";
  const dividerColor = isLightMode
    ? `${theme.colors.primary}1F`
    : "rgba(255,255,255,0.14)";

  return StyleSheet.create({
    section: {
      // Heading → its card: the same gap the lists use between two cards.
      gap: layout.betweenCards,
    },
    // The heading lines up with the text INSIDE the card below it (screen
    // gutter 20 + card padding 20), not with the card's edge — one vertical
    // line of text down the whole screen.
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    title: {
      color: headerTextColor,
      fontSize: 15,
      opacity: isLightMode ? 1 : 0.72,
      fontFamily: theme.text.fontFamily.medium,
    },
    linkButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    linkText: {
      color: headerTextColor,
      fontSize: 15,
      opacity: isLightMode ? 1 : 0.72,
      fontFamily: theme.text.fontFamily.medium,
    },
    linkIcon: {
      opacity: 0.72,
      marginTop: 1,
    },
    closeButton: {
      position: "absolute",
      top: 10,
      right: 10,
      width: 24,
      height: 24,
      justifyContent: "center",
      alignItems: "center",
      zIndex: 4,
    },
    card: {
      height: 130,
      overflow: "hidden",
      backgroundColor: cardBackgroundColor,
      borderWidth: 1,
      borderColor: cardBorderColor,
      borderRadius: 20,
      paddingHorizontal: 20,
      paddingVertical: 20,
    },
    loadingState: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyState: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    emptyText: {
      color: secondaryTextColor,
      fontSize: 14,
      fontFamily: theme.text.fontFamily.regular,
      textAlign: "center",
    },
    emptyCta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    emptyCtaText: {
      color: theme.colors.primary,
      fontSize: 14,
      fontFamily: theme.text.fontFamily.medium,
    },
    scrollArea: {
      flex: 1,
    },
    list: {
      gap: 14,
      paddingRight: 4,
    },
    // The × lives in the card's top-right corner, so the rows start below it
    // instead of squeezing past it. That buys the row the card's full inner
    // width, so the hours end on exactly the line the tasks card's checkbox
    // ends on — one right edge down the whole screen.
    listWithClose: {
      paddingTop: 14,
    },
    item: {
      gap: 8,
    },
    itemDivider: {
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: dividerColor,
    },
    dateText: {
      color: primaryTextColor,
      opacity: 0.5,
      fontSize: 15,
      fontFamily: theme.text.fontFamily.medium,
    },
    metaText: {
      color: primaryTextColor,
      opacity: 0.5,
      fontSize: 15,
      fontFamily: theme.text.fontFamily.medium,
    },
    summaryRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 12,
    },
    summaryLeftColumn: {
      flex: 1,
    },
    projectText: {
      color: primaryTextColor,
      opacity: 0.5,
      fontSize: 15,
      fontFamily: theme.text.fontFamily.medium,
    },
    photosRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 8,
    },
    photoSquare: {
      width: 38,
      height: 38,
      borderRadius: 8,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: isLightMode
        ? `${theme.colors.primary}26`
        : "rgba(255,255,255,0.28)",
    },
    photoImage: {
      width: "100%",
      height: "100%",
    },
    hoursInputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      justifyContent: "flex-end",
    },
    hoursInputMuted: {
      color: primaryTextColor,
      opacity: 0.5,
      fontSize: 15,
      fontFamily: theme.text.fontFamily.medium,
      textAlign: "right",
      padding: 0,
      minWidth: 22,
    },
    hoursSuffixMuted: {
      color: primaryTextColor,
      opacity: 0.5,
      fontSize: 15,
      fontFamily: theme.text.fontFamily.medium,
    },
    hoursSuffix: {
      color: "#FFFFFF",
      fontSize: 15,
      fontFamily: theme.text.fontFamily.medium,
    },
  });
}
