import { StyleSheet } from "react-native";
import { standardScreenContainer } from "../../../styles/screenLayout";
import { onDark } from "../../../theme/colorUtils";

export const createStyles = (c) =>
  StyleSheet.create({
    container: {
      ...standardScreenContainer,
      backgroundColor: c.background,
      gap: 0,
    },

    // Search bar (revealed by the header search button)
    searchBar: {
      marginTop: 12,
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
