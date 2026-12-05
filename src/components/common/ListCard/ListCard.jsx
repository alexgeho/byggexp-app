import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Badge } from "../ui/Badge";
import { useCardStyles } from "../../../styles/cards";
import { useTheme } from "../../../theme/ThemeContext";

/* Shared "projects list" style card, used for every entity list (projects, tasks, employees, tools).
   Owner 04.12: every list card is the same height — always three lines: the
   title (+ badge), `line2` (accent: usually a date) and `line3` (muted). Both
   lines are always drawn, one line each; an empty one shows «—». */
export function ListCard({
  onPress,
  selected,
  title,
  titleNumberOfLines = 1,
  badgeLabel,
  badgeStyle,
  // Semantic badge colour (Badge `tone`) — instead of a badgeStyle pair.
  badgeTone,
  leading,
  children,
  style,
  titleStyle,
  line2,
  line3,
}) {
  const { theme } = useTheme();
  const cardStyles = useCardStyles();
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      {...(onPress
        ? {
            onPress,
            activeOpacity: 0.85,
            accessibilityRole: "button",
            accessibilityLabel: typeof title === "string" ? title : undefined,
          }
        : {})}
      style={[
        cardStyles.card,
        // Theme the shared white card so every list card follows dark mode.
        // Light values match the static ones, so light theme is unchanged.
        {
          backgroundColor: theme.content.surface,
          borderColor: theme.content.surface,
        },
        selected && cardStyles.cardSelected,
        selected && { borderColor: theme.colors.primary },
        style,
      ]}
    >
      <View
        style={[cardStyles.cardHeader, leading && { alignItems: "center" }]}
      >
        {leading}

        <Text
          numberOfLines={titleNumberOfLines}
          ellipsizeMode="tail"
          style={[
            cardStyles.cardTitle,
            { color: theme.content.textPrimary },
            { fontFamily: theme.text.fontFamily.medium },
            titleStyle,
          ]}
        >
          {title}
        </Text>

        {badgeLabel ? (
          <Badge
            label={badgeLabel}
            tone={badgeTone}
            colors={StyleSheet.flatten(badgeStyle)}
          />
        ) : null}
      </View>

      {line2 !== undefined || line3 !== undefined ? (
        <>
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[
              cardStyles.cardPrimaryText,
              { color: theme.colors.primary },
            ]}
          >
            {line2 || "—"}
          </Text>
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[
              cardStyles.cardSecondaryText,
              { color: theme.content.textMuted },
            ]}
          >
            {line3 || "—"}
          </Text>
        </>
      ) : null}
      {children}
    </Container>
  );
}
