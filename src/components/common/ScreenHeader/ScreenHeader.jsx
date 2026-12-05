import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { BackButton } from "../BackButton/BackButton";
import { HeaderCheckButton } from "../ui/HeaderCheckButton";
import { useTheme } from "../../../theme/ThemeContext";
import { fontSize, fontWeight, size } from "../../../theme/tokens";
import { standardScreenHeader } from "../../../styles/screenLayout";

// THE screen header — one component for every screen, form and full-screen
// sheet: round back (left) · centred title 17/600 · right slot. Screen,
// FormHeader and EntityListScreen render this too, so a title never differs
// in size or weight between screens (owner 05.12).
//
// Props:
//  - title
//  - onBack      omit → an empty 44pt slot (the title stays centred)
//  - right       node for the right slot (HeaderTextButton, a round button…)
//  - onSave      the form's save → the round ✓ (HeaderCheckButton) on the
//                right. The ONE way a form saves (owner 05.12).
//  - saving / saveLabel / saveDisabled   for that ✓
//  - standalone  not inside a page container (a full-screen modal sheet): the
//                header adds the status-bar clearance and side gutters itself
//  - titleFit    a long title shrinks to fit instead of being cut (Planning:
//                two months «November – December 2026»)
//  - titleTestID
//  - style       extra spacing (FormHeader)
export function ScreenHeader({
  title,
  onBack,
  right = null,
  onSave,
  saving = false,
  saveLabel,
  saveDisabled = false,
  standalone = false,
  titleFit = false,
  titleTestID,
  style,
}) {
  const { theme } = useTheme();
  const rightNode = onSave ? (
    <HeaderCheckButton
      onPress={onSave}
      loading={saving}
      disabled={saveDisabled}
      accessibilityLabel={saveLabel}
    />
  ) : (
    right
  );
  return (
    <View style={[styles.header, standalone && styles.standalone, style]}>
      <View style={styles.side}>
        {onBack ? (
          <BackButton
            onPress={onBack}
            iconSource={require("../../../assets/Arrow-left.png")}
          />
        ) : null}
      </View>
      <Text
        style={[
          styles.title,
          {
            color: theme.content.textPrimary,
            fontFamily: theme.text?.fontFamily?.semiBold,
          },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit={titleFit}
        minimumFontScale={titleFit ? 0.5 : undefined}
        testID={titleTestID}
      >
        {title || ""}
      </Text>
      <View style={[styles.side, styles.sideRight]}>{rightNode}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    ...standardScreenHeader,
    gap: 8,
  },
  standalone: {
    paddingHorizontal: 16,
    paddingTop: 48 + 20, // notch (48) + header gap (20) — as the main screens
  },
  // Both sides are at least the round button wide, so the title is centred
  // whatever sits on either side.
  side: {
    minWidth: size.headerButton,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  sideRight: {
    alignItems: "flex-end",
  },
  title: {
    flex: 1,
    textAlign: "center",
    fontSize: fontSize.title,
    fontWeight: fontWeight.semiBold,
  },
});

export default ScreenHeader;
