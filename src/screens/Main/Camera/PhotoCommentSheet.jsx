import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, StyleSheet, TextInput, View } from "react-native";

import { BottomSheet } from "../../../components/common/BottomSheet/BottomSheet";
import { Button } from "../../../components/common/ui";
import { useTheme } from "../../../theme/ThemeContext";
import { fontSize, radius, spacing } from "../../../theme/tokens";

const THUMB = 72;

// Right after a photo is taken or picked (owner 14.12): write what it shows,
// or skip. Both buttons save the photo — «Hoppa över» just without a comment.
// Layout after the design review (owner 15.12): a small thumbnail beside the
// field (the worker has just seen the photo), two equal buttons in one row,
// everything above the keyboard; return saves.
export default function PhotoCommentSheet({ assets, onSubmit }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const visible = !!assets?.length;

  useEffect(() => {
    if (visible) {
      setComment("");
      setSaving(false);
    }
  }, [visible]);

  const submit = async (text) => {
    if (saving) return;
    setSaving(true);
    try {
      await onSubmit(text);
    } finally {
      setSaving(false);
    }
  };

  const first = assets?.[0];

  return (
    <BottomSheet
      closeOnBackdrop={false}
      visible={visible}
      onClose={() => submit("")}
      title={t("camera.photoComment.title")}
      testID="photo-comment-sheet"
    >
      <View style={styles.row}>
        {first?.uri ? (
          <Image
            source={{ uri: first.uri }}
            style={styles.thumb}
            resizeMode="cover"
          />
        ) : null}
        <TextInput
          style={styles.input}
          value={comment}
          onChangeText={setComment}
          placeholder={t("camera.photoComment.placeholder")}
          placeholderTextColor={theme.content.placeholder}
          multiline
          autoFocus
          returnKeyType="done"
          submitBehavior="submit"
          blurOnSubmit
          onSubmitEditing={() => submit(comment.trim())}
          testID="photo-comment-input"
        />
      </View>

      <View style={styles.actions}>
        <Button
          title={t("camera.photoComment.skip")}
          variant="outline"
          onPress={() => submit("")}
          disabled={saving}
          style={styles.action}
          testID="photo-comment-skip"
        />
        <Button
          title={t("common.save")}
          icon="check"
          onPress={() => submit(comment.trim())}
          loading={saving}
          style={styles.action}
          testID="photo-comment-save"
        />
      </View>
    </BottomSheet>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.md,
    },
    thumb: {
      width: THUMB,
      height: THUMB,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.border,
    },
    input: {
      flex: 1,
      minHeight: THUMB,
      maxHeight: 120,
      backgroundColor: c.inputSurface,
      borderRadius: radius.card,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      fontSize: fontSize.subhead,
      color: c.textPrimary,
      textAlignVertical: "top",
    },
    actions: {
      flexDirection: "row",
      gap: spacing.md,
    },
    action: { flex: 1 },
  });
