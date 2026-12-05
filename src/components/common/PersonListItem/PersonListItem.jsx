import React, { useMemo } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Badge } from "../ui/Badge";
import { Avatar } from "../ui/Avatar";
import { radius, spacing, fontSize } from "../../../theme/tokens";
import { useTheme } from "../../../theme/ThemeContext";

// Unified person row shared by every people list (worker pickers, chat list…).
// Single source of truth so lists cannot drift apart. Optional props cover the
// chat-specific extras (time, unread count, long-press, avatar tap).
// Memoized: this row is rendered by every people list (employees, chat,
// worker pickers), so a parent re-render (search keystroke, selection toggle)
// must not re-render every visible row — only the ones whose props changed.
const PersonListItemComponent = ({
  person = {},
  subtitle,
  meta, // optional second sub-line (e.g. project assignment on the employees list)
  statusBadge, // { label, backgroundColor, color }
  selectable = false,
  selected = false,
  timeAgo, // small grey suffix after the name (chat)
  unread = 0, // blue unread-count badge (chat, when not selecting)
  onPress,
  onLongPress,
  onAvatarPress,
  style, // optional row override (EntityListScreen owns the gap)
}) => {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const avatar = <Avatar name={person.name} uri={person.avatarUrl} size={44} />;
  // Unread chat: Figma marks it with a darker, bolder preview + a small dot
  // after the text — not a numbered badge.
  const isUnread = !selectable && !selected && unread > 0;

  return (
    <TouchableOpacity
      style={[styles.row, selected && styles.rowSelected, style]}
      activeOpacity={0.85}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={person.name || undefined}
      accessibilityState={selectable ? { selected } : undefined}
    >
      {onAvatarPress ? (
        <TouchableOpacity activeOpacity={0.85} onPress={onAvatarPress}>
          {avatar}
        </TouchableOpacity>
      ) : (
        avatar
      )}

      <View style={styles.rowBody}>
        <View style={styles.nameRow}>
          <Text
            style={[styles.rowName, selected && styles.rowTextOnSel]}
            numberOfLines={1}
          >
            {person.name || "—"}
            {timeAgo ? (
              <Text style={[styles.rowTime, selected && styles.rowTimeOnSel]}>
                {`  •  ${timeAgo}`}
              </Text>
            ) : null}
          </Text>
        </View>
        {subtitle ? (
          <View style={styles.previewRow}>
            <Text
              style={[
                styles.rowPreview,
                styles.previewText,
                selected && styles.rowTextOnSel,
                isUnread && styles.rowPreviewUnread,
              ]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
            {isUnread ? <View style={styles.unreadDot} /> : null}
          </View>
        ) : null}
        {meta ? (
          <Text
            style={[styles.rowMeta, selected && styles.rowTextOnSel]}
            numberOfLines={1}
          >
            {meta}
          </Text>
        ) : null}
      </View>

      {/* Trailing: status badge on top. Selection is shown by the whole card
          turning blue (rowSelected) — no radio, matching the Figma design.
          Unread is shown by the dot after the preview, not a numbered badge. */}
      <View style={styles.rowRight}>
        {statusBadge ? (
          <Badge
            label={statusBadge.label}
            backgroundColor={statusBadge.backgroundColor}
            color={statusBadge.color}
          />
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

export const PersonListItem = React.memo(PersonListItemComponent);

const createStyles = (c) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      // Figma: 16px between the avatar and the text column.
      gap: spacing.lg,
      // Figma card: #F8F8F8 fill with a white border (dark theme keeps surface).
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.surface,
      borderRadius: radius.card,
      // Owner 05.12: a person card is as tall as an order card (ListCard) —
      // the same padding 20, line gap 8, 28px name row (the badge's height)
      // and 14px lines.
      padding: 20,
      marginBottom: spacing.sm + 2,
    },
    rowRight: {
      alignSelf: "flex-start",
      alignItems: "flex-end",
      justifyContent: "flex-start",
      gap: spacing.lg,
    },
    rowSelected: {
      backgroundColor: "rgba(12, 119, 253, 0.6)",
      borderColor: "rgba(12, 119, 253, 0.6)",
    },
    rowBody: {
      flex: 1,
      alignSelf: "flex-start",
      // Same rhythm as ListCard: name row, then the two lines, 8 apart.
      gap: 8,
    },
    nameRow: {
      minHeight: 28,
    },
    rowName: {
      color: c.textPrimary,
      fontSize: fontSize.title,
      fontWeight: "500",
    },
    rowTime: {
      color: c.textMuted,
      fontSize: fontSize.footnote,
      fontWeight: "500",
    },
    rowTimeOnSel: {
      color: "rgba(255, 255, 255, 0.85)",
    },
    rowPreview: {
      color: c.textMuted,
      fontSize: fontSize.body,
      fontWeight: "500",
    },
    // Unread chat row (Figma): the preview turns navy and a dot follows it.
    // Weight stays 500 — Figma marks unread by colour + dot, not by bolding.
    previewRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    previewText: {
      flexShrink: 1,
    },
    rowPreviewUnread: {
      color: c.textPrimary,
    },
    unreadDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: c.textPrimary,
    },
    rowMeta: {
      color: c.placeholder,
      fontSize: fontSize.body,
      fontWeight: "500",
    },
    rowTextOnSel: {
      color: c.onAccent,
    },
  });

export default PersonListItem;
