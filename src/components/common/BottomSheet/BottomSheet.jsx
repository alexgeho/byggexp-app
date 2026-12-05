import React, { useMemo } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import useSheetEnter from "../../../hooks/useSheetEnter";
import { useTheme } from "../../../theme/ThemeContext";

// THE bottom sheet of the app (owner 05.12: one component for every sheet and
// picker window). The dimmed backdrop fades in and closes on tap, the sheet
// glides up from below, rides above the keyboard, and has an optional centred
// title. No drag bar: nothing drags (owner 05.12). Screens give only the
// content.
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  contentStyle,
  sheetStyle,
  testID,
  // false where a stray tap would lose work (a scanned receipt being reviewed).
  closeOnBackdrop = true,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const enter = useSheetEnter(visible);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={styles.backdrop}
          onPress={closeOnBackdrop ? onClose : undefined}
          testID={testID ? `${testID}-backdrop` : undefined}
        />
        <Animated.View
          style={[styles.sheet, sheetStyle, enter]}
          testID={testID}
        >
          <View style={[styles.content, contentStyle]}>
            {title ? (
              <Text
                style={[
                  styles.title,
                  { fontFamily: theme.text.fontFamily.semiBold },
                ]}
                numberOfLines={1}
              >
                {title}
              </Text>
            ) : null}
            {children}
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const createStyles = (c) =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: "flex-end",
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.4)",
    },
    sheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: 24,
      paddingBottom: 36,
      maxHeight: "90%",
    },
    content: {
      paddingHorizontal: 20,
      gap: 16,
      flexShrink: 1,
    },
    title: {
      color: c.textPrimary,
      fontSize: 22,
      textAlign: "center",
    },
  });

export default BottomSheet;
