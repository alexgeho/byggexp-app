import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, TextInput, View } from "react-native";

import { BottomSheet } from "../../../components/common/BottomSheet/BottomSheet";
import { Button } from "../../../components/common/ui";
import { useTheme } from "../../../theme/ThemeContext";
import { createStyles } from "./ExpenseReviewSheet.styles";

// Right after a photo is taken or picked (owner 14.12): write what it shows,
// or skip. Both buttons save the photo — «Hoppa över» just without a comment.
// Same look as the receipt review sheet next to it.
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
      {first?.uri ? (
        <Image
          source={{ uri: first.uri }}
          style={styles.preview}
          resizeMode="contain"
        />
      ) : null}

      <TextInput
        style={[styles.input, { minHeight: 48, marginBottom: 16 }]}
        value={comment}
        onChangeText={setComment}
        placeholder={t("camera.photoComment.placeholder")}
        multiline
        autoFocus
        testID="photo-comment-input"
      />

      {/* Owner 15.12: both buttons full width, one under the other — the
          blue «Spara» with a check is the step, «Hoppa över» is just as big. */}
      <View style={{ gap: 12 }}>
        <Button
          title={t("common.save")}
          icon="check"
          onPress={() => submit(comment.trim())}
          loading={saving}
          testID="photo-comment-save"
        />
        <Button
          title={t("camera.photoComment.skip")}
          variant="outline"
          onPress={() => submit("")}
          disabled={saving}
          testID="photo-comment-skip"
        />
      </View>
    </BottomSheet>
  );
}
