import React from "react";
import { Image, StyleSheet, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTranslation } from "react-i18next";
import { ListCard } from "../ListCard/ListCard";
import { useCardStyles } from "../../../styles/cards";
import { useTheme } from "../../../theme/ThemeContext";
import { onDark } from "../../../theme/colorUtils";
import { formatYmd } from "../../../utils/dateLocale";
import { getDocumentTypeMeta } from "../../../utils/documentPreview";

export const formatFileSize = (value) => {
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0) {
    return null;
  }
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  if (size < 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};

const formatUploaded = (value) => {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : formatYmd(date);
};

// THE document row of the app (owner 05.12: one component per kind) — the
// Documents screen, the order's and the task's Documents tabs. A ListCard like
// every other list card (same height): 28px thumbnail/icon + name + file-type
// badge, line 2 «Uppladdad <date>», line 3 the size (or what the caller passes,
// e.g. the order the file belongs to).
export function DocumentListItem({ document, onPress, line2, line3, style }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const cardStyles = useCardStyles();
  const typeMeta = getDocumentTypeMeta(document);
  const uploaded = formatUploaded(document?.uploadedAt || document?.createdAt);

  return (
    <ListCard
      onPress={onPress}
      style={style}
      title={document?.name || "—"}
      badgeLabel={typeMeta.label}
      badgeStyle={cardStyles.cardBadgeNeutral}
      leading={
        document?.isImage && document?.url ? (
          <Image source={{ uri: document.url }} style={styles.thumb} />
        ) : (
          <View
            style={[
              styles.thumb,
              styles.iconThumb,
              {
                backgroundColor: onDark(
                  theme.content,
                  theme.content.surfaceMuted,
                  "rgba(5, 45, 80, 0.06)",
                ),
              },
            ]}
          >
            <Icon
              name={typeMeta.icon}
              size={14}
              color={theme.content.textPrimary}
            />
          </View>
        )
      }
      line2={
        line2 !== undefined
          ? line2
          : uploaded
            ? t("documents.uploaded", { date: uploaded })
            : null
      }
      line3={line3 !== undefined ? line3 : formatFileSize(document?.size)}
    />
  );
}

// Same 28px leading slot as ToolListCard's photo, so the name row stays 28 and
// the card keeps the ListCard height.
const styles = StyleSheet.create({
  thumb: {
    width: 28,
    height: 28,
    borderRadius: 8,
    marginRight: 12,
  },
  iconThumb: {
    alignItems: "center",
    justifyContent: "center",
  },
});

export default DocumentListItem;
