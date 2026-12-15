import React, { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Keyboard,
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
  // iOS: the sheet's bottom stands on the keyboard's top edge (owner 15.12 —
  // KeyboardAvoidingView inside a Modal left the last button ~12pt under the
  // keyboard). Android resizes the window itself (softwareKeyboardLayoutMode
  // resize), so nothing to add there.
  const keyboardHeight = useIosKeyboardHeight(visible);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable
          style={styles.backdrop}
          onPress={closeOnBackdrop ? onClose : undefined}
          testID={testID ? `${testID}-backdrop` : undefined}
        />
        <Animated.View
          style={[
            styles.sheet,
            keyboardHeight ? { paddingBottom: keyboardHeight + 16 } : null,
            sheetStyle,
            enter,
          ]}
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
      </View>
    </Modal>
  );
}

function useIosKeyboardHeight(active) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios" || !active) {
      setHeight(0);
      return undefined;
    }
    const show = Keyboard.addListener("keyboardWillShow", (event) =>
      setHeight(event?.endCoordinates?.height || 0),
    );
    const hide = Keyboard.addListener("keyboardWillHide", () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [active]);
  return height;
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
