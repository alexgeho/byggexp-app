import { StyleSheet } from "react-native";
import {
  standardScreenContainer,
  standardScreenHeader,
} from "../../../styles/screenLayout";
import { onDark } from "../../../theme/colorUtils";

export const createStyles = (c) =>
  StyleSheet.create({
    container: {
      ...standardScreenContainer,
      backgroundColor: c.background,
      gap: 0,
    },
    centered: {
      ...standardScreenContainer,
      // The shared container carries a fixed light page colour, which the
      // loading state showed as a light page in the dark app.
      backgroundColor: onDark(c, c.background, "#EEEEEE"),
    },
    header: {
      ...standardScreenHeader,
    },
    headerTitle: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 20,
      textAlign: "center",
    },
    searchButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: "#FFFFFF50",
    },

    // Search bar (revealed by the header search button)
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      height: 48,
      marginTop: 12,
      paddingHorizontal: 14,
      borderRadius: 16,
      backgroundColor: onDark(c, c.inputSurface, "#052D500D"),
    },
    searchInput: {
      flex: 1,
      fontSize: 15,
      color: c.textPrimary,
      padding: 0,
    },

    // Spacing around the shared segmented switch (PeriodTabs).
    tabs: {
      marginTop: 12,
    },
    attachButton: {
      marginTop: 12,
    },
    contentScroll: {
      flex: 1,
      width: "100%",
    },
    contentScrollContent: {
      paddingTop: 20,
      paddingBottom: 150,
      gap: 24,
    },

    // Receipt tile: image fills the thumb, amount sits in a bottom overlay.
    thumbImage: {
      ...StyleSheet.absoluteFillObject,
    },
    receiptPlaceholderIcon: {
      width: 26,
      height: 26,
      opacity: 0.5,
    },
    receiptAmount: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 6,
      paddingVertical: 4,
      // Sits on the receipt photo: it has to darken, not wash out.
      backgroundColor: onDark(
        c,
        "rgba(0, 0, 0, 0.45)",
        "rgba(5, 45, 80, 0.55)",
      ),
    },
    receiptAmountText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "600",
      textAlign: "center",
    },

    // Empty states
    emptyBlock: {
      marginTop: 40,
      padding: 24,
      alignItems: "center",
    },
    emptyIcon: {
      width: 28,
      height: 28,
      marginBottom: 12,
      opacity: 0.6,
    },
    emptyBlockTitle: {
      color: c.textPrimary,
      fontSize: 17,
      textAlign: "center",
      marginBottom: 6,
    },
    emptyBlockText: {
      color: c.textMuted,
      fontSize: 14,
      lineHeight: 20,
      textAlign: "center",
    },

    loadingContent: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingBottom: 140,
    },

    // Receipt scan overlay
    scanOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: onDark(
        c,
        "rgba(0, 0, 0, 0.35)",
        "rgba(5, 45, 80, 0.55)",
      ),
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
    },
    scanOverlayText: {
      color: "#ffffff",
      fontSize: 15,
      fontWeight: "600",
    },

    // Full-screen photo preview
  });
