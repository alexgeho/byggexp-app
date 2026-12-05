import { StyleSheet } from "react-native";
import {
  standardScreenContainer,
  standardScreenHeader,
} from "../../../styles/screenLayout";
import { onDark } from "../../../theme/colorUtils";
import { radius, size } from "../../../theme/tokens";
import {
  fieldLabelType,
  fieldValueUnderLabelType,
} from "../../../components/common/FieldRow/FieldRow.styles";

export const createStyles = (c) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    pageContainer: {
      ...standardScreenContainer,
      backgroundColor: c.background,
      paddingBottom: 0,
    },
    contentScroll: {
      flex: 1,
      width: "100%",
    },
    contentContainer: {
      paddingBottom: 140,
      gap: 12,
    },
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.background,
    },
    loadingText: {
      marginTop: 12,
      color: c.textMuted,
    },
    accessDeniedContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      backgroundColor: c.background,
    },
    accessDeniedText: {
      fontSize: 22,
      fontWeight: "700",
      color: c.textPrimary,
      marginBottom: 8,
    },
    accessDeniedSubtext: {
      fontSize: 15,
      color: c.textMuted,
      textAlign: "center",
      marginBottom: 24,
    },
    backButton: {
      backgroundColor: "#0091FF",
      paddingVertical: 12,
      paddingHorizontal: 24,
      borderRadius: radius.control,
    },
    backButtonText: {
      color: "#ffffff",
      fontSize: 16,
      fontWeight: "600",
    },
    header: {
      ...standardScreenHeader,
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: 17,
      fontWeight: "600",
    },
    sectionLabel: {
      marginBottom: 8,
      marginTop: 8,
      paddingHorizontal: 8,
      color: c.textMuted,
      fontSize: 13,
      fontWeight: "600",
    },
    // Same card as the shared FieldCard: white surface, one card radius, no
    // outline — a task form must not look different from a project form.
    groupCard: {
      backgroundColor: c.surface,
      borderRadius: radius.card,
      overflow: "hidden",
      marginBottom: 12,
    },
    // 62 = FieldRow floating row height (label 16 + 2 + value 20 + 2×12).
    groupRow: {
      minHeight: 62,
      paddingHorizontal: 16,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    groupRowLast: {
      borderBottomWidth: 0,
    },
    // iOS inset-grouped separators: a hairline child line between rows, inset
    // past the leading icon (16 pad + 30 badge + 12 gap) or to the label when
    // the row has no icon. Same lines the settings/menu lists use.
    rowSep: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.divider,
      marginLeft: 16,
    },
    rowSepIcon: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.divider,
      marginLeft: 52,
    },
    groupRowDisabled: {
      opacity: 0.45,
    },
    rowContent: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    rowIcon: {
      width: 24,
      height: 24,
      borderRadius: 5,
      alignItems: "center",
      justifyContent: "center",
    },
    rowTextContainer: {
      flex: 1,
    },
    rowLabel: fieldLabelType(c),
    rowValue: {
      color: c.textPrimary,
      ...fieldValueUnderLabelType,
    },
    rowPlaceholder: {
      color: c.textMuted,
    },
    rowHint: {
      color: c.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    clearInlineButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: onDark(c, c.surfaceMuted, "rgba(5, 45, 80, 0.06)"),
    },
    inputWrapper: {
      width: "100%",
    },
    textAreaWrapper: {
      width: "100%",
    },
    inputLabel: fieldLabelType(c),
    input: {
      color: c.textPrimary,
      fontSize: 16,
      paddingVertical: 0,
    },
    inputLine: {
      lineHeight: 20,
    },
    textArea: {
      // Short by default — the description is usually one line; it grows as the
      // user types.
      minHeight: 20,
      textAlignVertical: "top",
      paddingTop: 0,
    },
    textAreaLarge: {
      minHeight: 100,
      textAlignVertical: "top",
      paddingTop: 6,
    },
    documentsGrid: {
      width: "100%",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 12,
    },
    documentCard: {
      width: "23%",
      height: 84,
      backgroundColor: onDark(c, c.surfaceMuted, "#EFEFF0"),
      borderRadius: 12,
      overflow: "hidden",
    },
    documentImage: {
      width: "100%",
      height: "100%",
    },
    documentFileContent: {
      flex: 1,
      alignItems: "flex-start",
      justifyContent: "space-between",
      padding: 8,
    },
    documentName: {
      color: c.textPrimary,
      fontSize: 10,
      lineHeight: 12,
      fontWeight: "500",
    },
    documentTypeBadge: {
      color: c.textPrimary,
      fontSize: 10,
      fontWeight: "700",
    },
    projectPickerOverlay: {
      flex: 1,
      backgroundColor: onDark(
        c,
        "rgba(0, 0, 0, 0.35)",
        "rgba(5, 45, 80, 0.28)",
      ),
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 20,
    },
    projectPickerCard: {
      width: "100%",
      maxWidth: 420,
      maxHeight: "75%",
      backgroundColor: c.surface,
      borderRadius: radius.sheet,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    projectPickerHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    projectPickerTitle: {
      color: c.textPrimary,
      fontSize: 18,
      fontWeight: "600",
    },
    projectPickerClose: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: onDark(c, c.surfaceMuted, "rgba(5, 45, 80, 0.06)"),
    },
    // Multi-select picker: the header button confirms the choice.
    projectPickerDone: {
      backgroundColor: "#3183FF",
    },
    projectPickerList: {
      width: "100%",
    },
    projectPickerListContent: {
      gap: 8,
    },
    projectPickerEmpty: {
      color: c.textMuted,
      fontSize: 15,
      textAlign: "center",
      paddingVertical: 20,
    },
    projectPickerItem: {
      minHeight: 58,
      borderRadius: radius.card,
      paddingHorizontal: 14,
      paddingVertical: 10,
      backgroundColor: onDark(c, c.surfaceMuted, "rgba(5, 45, 80, 0.04)"),
      borderWidth: 1,
      borderColor: onDark(c, c.divider, "rgba(5, 45, 80, 0.06)"),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    projectPickerItemSelected: {
      borderColor: "#0091FF",
      backgroundColor: "rgba(0, 145, 255, 0.08)",
    },
    projectPickerItemText: {
      flex: 1,
    },
    projectPickerItemTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontWeight: "600",
    },
    projectPickerItemSubtitle: {
      color: c.textMuted,
      fontSize: 13,
      marginTop: 2,
    },
    createButton: {
      height: size.control,
      marginTop: 12,
      marginBottom: 16,
      borderRadius: radius.control,
      backgroundColor: "#0091FF",
      alignItems: "center",
      justifyContent: "center",
    },
    createButtonDisabled: {
      opacity: 0.7,
    },
    createButtonText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "700",
    },
    datePickerOverlay: {
      flex: 1,
      backgroundColor: onDark(c, c.divider, "rgba(5, 45, 80, 0.28)"),
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 20,
    },
    datePickerCard: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: c.surface,
      borderRadius: radius.sheet,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    datePickerTitle: {
      color: c.textPrimary,
      fontSize: 18,
      fontWeight: "600",
      textAlign: "center",
      marginBottom: 12,
    },
    datePickerButton: {
      marginTop: 12,
      alignSelf: "center",
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: radius.control,
      backgroundColor: "#0091FF",
    },
    datePickerButtonText: {
      color: "#FFFFFF",
      fontWeight: "600",
    },
    scheduleRow: {
      minHeight: 62,
      paddingHorizontal: 16,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    scheduleLabel: {
      color: c.textPrimary,
      fontSize: 16,
      fontWeight: "400",
    },
    hintText: {
      color: c.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    dateChips: {
      flexDirection: "row",
      flexShrink: 1,
      gap: 8,
    },
    dateChip: {
      backgroundColor: "#7676801F",
      paddingHorizontal: 12,
      height: 34,
      borderRadius: radius.control,
      justifyContent: "center",
    },
    dateChipText: {
      color: c.textPrimary,
      fontSize: 14,
      fontWeight: "400",
    },
    dateChipPlaceholder: {
      color: c.textMuted,
    },
    sheetOverlay: {
      flex: 1,
      backgroundColor: onDark(
        c,
        "rgba(0, 0, 0, 0.35)",
        "rgba(5, 45, 80, 0.32)",
      ),
      justifyContent: "flex-end",
    },
    sheetBackdrop: {
      flex: 1,
    },
    sheetCard: {
      maxHeight: "88%",
      backgroundColor: onDark(c, c.background, "#EEF5FB"),
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 24,
    },
    sheetHeader: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    sheetTitle: {
      color: c.textPrimary,
      fontSize: 20,
      fontWeight: "600",
    },
    sheetCloseButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: onDark(c, c.surfaceMuted, "rgba(5, 45, 80, 0.06)"),
    },
    sheetScroll: {
      width: "100%",
    },
    sheetContent: {
      paddingBottom: 16,
    },
    sheetSection: {
      marginBottom: 16,
    },
    sheetSectionTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontWeight: "600",
      marginBottom: 8,
    },
    sheetGroupCard: {
      backgroundColor: onDark(c, c.surface, "rgba(255, 255, 255, 0.7)"),
      borderRadius: radius.card,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: c.border,
    },
    notificationRow: {
      minHeight: 68,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    sheetSearchBar: {
      height: size.control,
      borderRadius: radius.control,
      backgroundColor: c.surface,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      gap: 10,
      marginTop: 10,
      borderWidth: 1,
      borderColor: c.border,
    },
    sheetSearchInput: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 15,
    },
    sheetLoadingContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 18,
      gap: 8,
    },
    sheetLoadingText: {
      color: c.textMuted,
      fontSize: 13,
    },
    sheetEmptyText: {
      color: c.textMuted,
      fontSize: 13,
      textAlign: "center",
      paddingVertical: 18,
    },
    workerPickerList: {
      gap: 8,
      marginTop: 10,
    },
    workerPickerItem: {
      minHeight: 62,
      borderRadius: radius.card,
      paddingHorizontal: 14,
      paddingVertical: 10,
      backgroundColor: c.surface,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    workerAvatarPlaceholder: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: onDark(c, c.inputSurface, "#D9E8F5"),
      alignItems: "center",
      justifyContent: "center",
    },
    workerAvatarInitials: {
      color: c.textPrimary,
      fontSize: 13,
      fontWeight: "600",
    },
    workerPickerText: {
      flex: 1,
    },
    workerName: {
      color: c.textPrimary,
      fontSize: 15,
      fontWeight: "600",
      marginBottom: 2,
    },
    workerRole: {
      color: c.textMuted,
      fontSize: 13,
    },
    workerCheckbox: {
      width: 24,
      height: 24,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: onDark(c, c.divider, "rgba(5, 45, 80, 0.18)"),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
    },
    workerCheckboxSelected: {
      backgroundColor: "#0091FF",
      borderColor: "#0091FF",
    },
    messageBox: {
      backgroundColor: onDark(c, c.surface, "rgba(255, 255, 255, 0.7)"),
      borderRadius: radius.card,
      padding: 16,
      marginTop: 10,
      borderWidth: 1,
      borderColor: c.border,
    },
    notificationMessageInput: {
      minHeight: 44,
    },
    repeatDescription: {
      color: c.textMuted,
      fontSize: 13,
      lineHeight: 18,
      marginBottom: 8,
    },
    repeatCard: {
      backgroundColor: onDark(c, c.surface, "rgba(255, 255, 255, 0.7)"),
      borderRadius: radius.card,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: c.border,
    },
    repeatOptionRow: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    repeatOptionTitle: {
      color: c.textPrimary,
      fontSize: 15,
      fontWeight: "600",
      marginBottom: 4,
    },
    repeatOptionTitleDisabled: {
      color: c.textMuted,
    },
    repeatOptionHint: {
      color: c.textMuted,
      fontSize: 12,
      lineHeight: 17,
    },
    repeatOptionHintDisabled: {
      color: onDark(c, c.textMuted, "rgba(105, 129, 150, 0.8)"),
    },
    radioOuter: {
      width: 22,
      height: 22,
      borderRadius: 999,
      borderWidth: 2,
      borderColor: onDark(c, c.border, "#C5D4E2"),
      alignItems: "center",
      justifyContent: "center",
    },
    radioOuterSelected: {
      borderColor: "#0091FF",
    },
    radioOuterDisabled: {
      opacity: 0.55,
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 999,
      backgroundColor: "#0091FF",
    },
    intervalBox: {
      backgroundColor: onDark(c, c.surface, "rgba(255, 255, 255, 0.7)"),
      borderRadius: radius.card,
      padding: 16,
      marginTop: 10,
      borderWidth: 1,
      borderColor: c.border,
      gap: 8,
    },
    intervalInput: {
      height: size.control,
      borderRadius: radius.control,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: onDark(c, c.divider, "rgba(5, 45, 80, 0.12)"),
      paddingHorizontal: 14,
      color: c.textPrimary,
      fontSize: 16,
      fontWeight: "500",
    },
    sheetDoneButton: {
      height: size.control,
      borderRadius: radius.control,
      backgroundColor: "#0091FF",
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    sheetDoneButtonText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "600",
    },
  });
