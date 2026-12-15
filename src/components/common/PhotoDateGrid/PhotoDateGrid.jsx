import React, { useMemo, useState } from "react";
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import Icon from "react-native-vector-icons/Feather";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../../theme/ThemeContext";
import { onDark } from "../../../theme/colorUtils";
import { formatShiftDayLabel, resolveUploadUrl } from "../../../utils/shifts";

const GAP = 10;
const COLS = 3;
// Until the grid has measured itself: the page width minus the 16px gutters.
const FALLBACK_WIDTH = Dimensions.get("window").width - 32;

// THE photos-by-date grid of the app (owner 05.12: one component per kind) —
// Camera (photos and receipts), the order's Photos tab and the chat profile.
// `sections`: [{ date, label?, count?, items }], newest first. A section shows
// «<day> · N foton» on top and a 3-up grid of square 6px-radius tiles under it.
// Default tile = the photo (`item.url`), tap → onPressItem(item, uri) (the
// screen opens ImagePreviewModal); a receipt (`item.isReceipt`) gets the small
// orange tag; a photo taken without a shift (`item.loose`) the red «!»; a photo with a comment (`item.comment`) shows it as one line
// with «…» on a dark strip along the tile's bottom (owner 15.12) — the full
// text is in the preview. `renderTile(item)` replaces the tile's content
// (Camera receipts).
export function PhotoDateGrid({
  sections,
  onPressItem,
  onLongPressItem,
  renderTile,
  keyExtractor,
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const c = theme.content;
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  const thumb = Math.floor((width - GAP * (COLS - 1)) / COLS);
  const styles = useMemo(() => createStyles(c, thumb), [c, thumb]);

  return (
    <View
      style={styles.list}
      onLayout={(event) => {
        const next = event.nativeEvent.layout.width;
        if (next && Math.abs(next - width) > 1) {
          setWidth(next);
        }
      }}
    >
      {sections.map((section) => {
        const items = section.items || [];
        return (
          <View key={section.date || "nodate"} style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text
                style={[
                  styles.sectionDate,
                  { fontFamily: theme.text.fontFamily.medium },
                ]}
              >
                {section.label ??
                  (section.date ? formatShiftDayLabel(section.date) : "")}
              </Text>
              <Text
                style={[
                  styles.sectionCount,
                  { fontFamily: theme.text.fontFamily.regular },
                ]}
              >
                {t("camera.photoCount", {
                  count: section.count ?? items.length,
                })}
              </Text>
            </View>

            <View style={styles.grid}>
              {items.map((item, index) => {
                const uri = item?.url ? resolveUploadUrl(item.url) : null;
                return (
                  <TouchableOpacity
                    key={
                      keyExtractor
                        ? keyExtractor(item, index)
                        : `${item?.url}-${index}`
                    }
                    activeOpacity={0.85}
                    disabled={!onPressItem && !onLongPressItem}
                    onPress={
                      onPressItem ? () => onPressItem(item, uri) : undefined
                    }
                    onLongPress={
                      onLongPressItem ? () => onLongPressItem(item) : undefined
                    }
                    style={styles.tile}
                  >
                    {renderTile ? (
                      renderTile(item)
                    ) : (
                      <>
                        <ExpoImage
                          source={uri}
                          style={StyleSheet.absoluteFill}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          transition={0}
                        />
                        {item?.comment ? (
                          <View style={styles.caption}>
                            <Text
                              style={[
                                styles.captionText,
                                { fontFamily: theme.text.fontFamily.medium },
                              ]}
                              numberOfLines={1}
                            >
                              {item.comment}
                            </Text>
                          </View>
                        ) : null}
                        {item?.loose ? (
                          // Taken without a shift (owner 15.12): the «!»,
                          // same round tag as the receipt one.
                          <View
                            style={[styles.receiptTag, styles.looseTag]}
                            testID="photo-tile-loose"
                          >
                            <Text style={styles.looseTagText}>!</Text>
                          </View>
                        ) : null}
                        {item?.isReceipt ? (
                          <View style={styles.receiptTag}>
                            <Icon name="file-text" size={12} color="#FFFFFF" />
                          </View>
                        ) : null}
                      </>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (c, thumb) =>
  StyleSheet.create({
    list: {
      width: "100%",
      gap: 24,
    },
    section: {
      gap: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionDate: {
      color: c.textPrimary,
      fontSize: 16,
    },
    sectionCount: {
      color: c.textMuted,
      fontSize: 14,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: GAP,
    },
    tile: {
      width: thumb,
      height: thumb,
      // Figma: photo thumbnails use a 6px radius.
      borderRadius: 6,
      backgroundColor: onDark(c, c.inputSurface, "#E5E9ED"),
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    caption: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 8,
      paddingVertical: 5,
      backgroundColor: "rgba(0,0,0,0.55)",
    },
    captionText: {
      color: "#FFFFFF",
      fontSize: 12,
      lineHeight: 16,
    },
    looseTag: {
      backgroundColor: "#EF4444",
    },
    looseTagText: {
      color: "#FFFFFF",
      fontSize: 14,
      lineHeight: 16,
      fontWeight: "800",
    },
    receiptTag: {
      position: "absolute",
      top: 6,
      right: 6,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: "#F59E0B",
      alignItems: "center",
      justifyContent: "center",
    },
  });

export default PhotoDateGrid;
