import React, { useMemo } from "react";
import { View, StyleSheet } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { standardScreenContainer } from "../../../styles/screenLayout";
import { ScreenHeader } from "../ScreenHeader/ScreenHeader";

// Themed screen scaffold shared by every screen: it owns the (theme-aware)
// background, side gutters and safe-area padding, plus the one ScreenHeader
// (back button · centred title · optional right slot).
//
// Props:
//  - title: centred header title (omit to hide the title text)
//  - onBack: back handler (omit to hide the back button)
//  - right: node rendered on the header's right (e.g. a HeaderTextButton)
//  - onSave / saving / saveLabel / saveDisabled: the form's round ✓ on the right
//  - header: false to skip the header row entirely
//  - style: extra styles for the outer container
export function Screen({
  title,
  onBack,
  right,
  onSave,
  saving,
  saveLabel,
  saveDisabled,
  header = true,
  style,
  children,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);

  return (
    <View style={[styles.container, style]}>
      {header ? (
        <ScreenHeader
          title={title}
          onBack={onBack}
          right={right}
          onSave={onSave}
          saving={saving}
          saveLabel={saveLabel}
          saveDisabled={saveDisabled}
        />
      ) : null}
      {children}
    </View>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    container: {
      ...standardScreenContainer,
      backgroundColor: c.background,
    },
  });

export default Screen;
