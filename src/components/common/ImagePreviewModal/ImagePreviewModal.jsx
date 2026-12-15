import React, { useContext } from "react";
import { Modal, TouchableOpacity, Image, StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/Feather";
import { Button } from "../ui/Button";

// THE photo preview of the app: full-screen, tap-anywhere-to-dismiss. Pass the
// image `uri` (null/empty hides the modal) and an `onClose` handler. Used by
// every photo (PhotoDateGrid on Camera / order / chat profile, Arbetspass day
// photos). Optional `onDelete` shows a trash button in the top-right corner.
// Optional `caption` — the photo's comment — sits under the photo (owner 14.12).
// Optional `action` { title, icon, onPress } — one button at the bottom (a
// photo without a shift: «Lägg till i arbetspass», owner 15.12).
export const ImagePreviewModal = ({
  uri,
  onClose,
  onDelete,
  caption,
  action,
}) => {
  const { t } = useTranslation();
  // Context, not the hook: a screen rendered without the provider (tests)
  // still gets the preview, with a 0 inset.
  const insets = useContext(SafeAreaInsetsContext) || { top: 0, bottom: 0 };
  return (
    <Modal
      visible={!!uri}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t("a11y.close")}
      >
        {uri ? (
          <Image source={{ uri }} style={styles.image} resizeMode="contain" />
        ) : null}
        {/* A visible way out (owner 15.12): the ✕ in the top-left corner,
            same round button as the trash on the right. */}
        <TouchableOpacity
          style={[
            styles.roundButton,
            styles.closeButton,
            { top: insets.top + 8 },
          ]}
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("a11y.close")}
          testID="image-preview-close"
        >
          <Icon name="x" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        {caption ? (
          <Text
            style={[
              styles.caption,
              { bottom: (insets.bottom || 0) + 24 + (action ? 60 : 0) },
            ]}
            testID="image-preview-caption"
          >
            {caption}
          </Text>
        ) : null}
        {action ? (
          <Button
            title={action.title}
            icon={action.icon}
            onPress={action.onPress}
            style={[styles.action, { bottom: (insets.bottom || 0) + 16 }]}
            testID="image-preview-action"
          />
        ) : null}
        {onDelete ? (
          <TouchableOpacity
            style={[
              styles.roundButton,
              styles.deleteButton,
              { top: insets.top + 8 },
            ]}
            onPress={onDelete}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("common.delete")}
          >
            <Icon name="trash-2" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  closeButton: {
    left: 16,
  },
  deleteButton: {
    right: 16,
  },
  roundButton: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  action: {
    position: "absolute",
    left: 16,
    right: 16,
  },
  caption: {
    position: "absolute",
    left: 16,
    right: 16,
    color: "#FFFFFF",
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
  },
});

export default ImagePreviewModal;
