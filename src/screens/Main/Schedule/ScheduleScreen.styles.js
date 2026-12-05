import { StyleSheet } from "react-native";
import {
  standardScreenContainer,
  standardScreenHeader,
} from "../../../styles/screenLayout";
import { layout } from "../../../theme/spacing";

export const createStyles = (c) =>
  StyleSheet.create({
    container: {
      ...standardScreenContainer,
      backgroundColor: c.background,
    },
    header: {
      ...standardScreenHeader,
    },
    monthLabel: {
      flex: 1,
      marginHorizontal: 12,
      textAlign: "center",
      color: c.textPrimary,
      fontSize: 17,
      fontFamily: "DMSans-SemiBold",
    },
    // As wide as the back button, so the title is centred on the screen.
    headerSide: {
      width: 44,
    },
    viewRow: {
      paddingVertical: 10,
    },
    // The header already keeps its gap under itself; the people sit right
    // after it, and the card keeps the same gap after the people.
    peopleRow: {},
    // The shared Pill (ui/Pills) with the person's colour box; a hidden
    // person's pill is dimmed.
    personChip: {
      maxWidth: 180,
    },
    personChipOff: {
      opacity: 0.55,
    },
    personDot: {
      width: 18,
      height: 18,
      borderRadius: 5,
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    timelineCard: {
      flex: 1,
      marginTop: layout.headerToContent,
      backgroundColor: c.surface,
      borderRadius: 16,
      overflow: "hidden",
    },
    centered: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
  });
