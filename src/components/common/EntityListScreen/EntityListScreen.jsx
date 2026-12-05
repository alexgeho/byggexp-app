import React, { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import Icon from "react-native-vector-icons/Feather";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../theme/ThemeContext";
import { BackButton } from "../BackButton/BackButton";
import { layout, space } from "../../../theme/spacing";
import { BottomBar } from "../BottomBar/BottomBar";
import {
  standardScreenContainer,
  standardScreenHeader,
} from "../../../styles/screenLayout";

// The one entity-list screen: header, optional filter chips, cards, swipe-left
// delete and a "+" that opens the create screen. Every list (clients, articles,
// offers, invoices…) renders through this, so a change to the layout, the
// swipe action or the empty state lands on all of them at once.
//
// Props:
//   title        header text
//   data         rows to render
//   loading      shows a spinner instead of the list
//   keyExtractor (item, index) => string
//   renderCard   (item) => element — just the card; the swipe wrapper is ours
//   filters      [{ value, label }] — omit for no filter row
//   activeFilter / onFilterChange
//   onDelete     (item) => Promise — omit to disable swipe-delete
//   emptyText    shown when there is nothing to list
//   addScreen    route the "+" opens (omit to hide "+")
//   headerRight  optional element in place of the header's right spacer
//   beforeList   element rendered under the filters — for a screen's own
//                controls (a project filter, status pills…)
//   sections / renderSectionHeader — render a SectionList instead of a flat
//                list, for lists grouped by something (tasks by project)
//   listHeader   element pinned above the first row (an "all projects" card…)
//   onBack / onNavigateHome / onNavigateMenu — override the default
//                navigation, for a screen that has to guard leaving
//   onAdd        function alternative to addScreen
//   hideBack     no back button (a list that IS the home screen)
//   addIcon      Feather glyph for the "+" button (default plus);
//                "mci:<name>" for a MaterialCommunityIcons glyph
//   leftAction   { icon, label, color, onPress } revealed by swiping RIGHT —
//                the Mail-style counterpart to the delete swipe
//   canDelete    (item) => bool — rows where swipe-delete is off (yourself)
//   emptySubtitle second, smaller line under emptyText
// The single gap between anything in a list — from the app's one scale.
const ROW_GAP = layout.betweenCards;

export function EntityListScreen({
  title,
  data,
  loading = false,
  keyExtractor,
  renderCard,
  filters,
  activeFilter,
  onFilterChange,
  onDelete,
  emptyText,
  addScreen,
  addParams,
  headerRight,
  beforeList,
  sections,
  renderSectionHeader,
  listHeader,
  onBack,
  onNavigateHome,
  onNavigateMenu,
  onAdd,
  leftAction,
  hideBack = false,
  addIcon,
  canDelete,
  emptySubtitle,
}) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);

  const renderDeleteAction = useCallback(
    (item) => (
      <TouchableOpacity
        style={styles.swipeDeleteAction}
        activeOpacity={0.85}
        onPress={() => onDelete(item)}
        accessibilityRole="button"
        accessibilityLabel={t("common.delete")}
      >
        <Icon name="trash-2" size={22} color="#FFFFFF" />
        <Text style={styles.swipeDeleteText}>{t("common.delete")}</Text>
      </TouchableOpacity>
    ),
    [onDelete, styles, t],
  );

  const renderLeftAction = useCallback(
    (item) => (
      <TouchableOpacity
        style={[
          styles.swipeDeleteAction,
          {
            backgroundColor: leftAction.color || "#0785F4",
            marginLeft: 0,
            marginRight: 8,
          },
        ]}
        activeOpacity={0.85}
        onPress={() => leftAction.onPress(item)}
        accessibilityRole="button"
        accessibilityLabel={leftAction.label}
      >
        <Icon name={leftAction.icon} size={22} color="#FFFFFF" />
        <Text style={styles.swipeDeleteText}>{leftAction.label}</Text>
      </TouchableOpacity>
    ),
    [leftAction, styles],
  );

  // One row, wrapped in the swipe action when the screen allows deleting.
  // A list header ("All projects") is a row like any other, so it keeps the
  // same gap to the first card instead of sitting glued to it.
  const headerComponent = listHeader ? (
    <View style={styles.listHeaderWrap}>{listHeader}</View>
  ) : null;

  const renderRow = useCallback(
    (item) => {
      const card = renderCard(item);
      const deletable = Boolean(onDelete) && (!canDelete || canDelete(item));
      if (!deletable && !leftAction) {
        return <View style={styles.rowGap}>{card}</View>;
      }
      return (
        <Swipeable
          renderRightActions={
            deletable ? () => renderDeleteAction(item) : undefined
          }
          renderLeftActions={
            leftAction ? () => renderLeftAction(item) : undefined
          }
          overshootRight={false}
          overshootLeft={false}
          friction={2}
          rightThreshold={40}
          leftThreshold={40}
        >
          <View style={styles.rowGap}>{card}</View>
        </Swipeable>
      );
    },
    [
      onDelete,
      canDelete,
      leftAction,
      renderCard,
      renderDeleteAction,
      renderLeftAction,
      styles.rowGap,
    ],
  );

  const emptyComponent = (
    <View style={styles.emptyState}>
      <Text style={styles.emptyTitle}>{emptyText}</Text>
      {emptySubtitle ? (
        <Text style={styles.emptySubtitle}>{emptySubtitle}</Text>
      ) : null}
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.pageContainer}>
        <View style={styles.header}>
          {hideBack ? (
            <View style={styles.headerSpacer} />
          ) : (
            <BackButton
              onPress={onBack || (() => navigation.goBack())}
              iconSource={require("../../../assets/Arrow-left.png")}
            />
          )}
          <Text style={styles.headerTitle}>{title}</Text>
          {headerRight || <View style={styles.headerSpacer} />}
        </View>

        {filters?.length ? (
          <View style={styles.filterRow}>
            {filters.map((filter) => {
              const active = activeFilter === filter.value;
              return (
                <TouchableOpacity
                  key={filter.value}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => onFilterChange(filter.value)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.filterTextActive,
                    ]}
                  >
                    {filter.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}

        {beforeList ? (
          <View style={styles.beforeListGap}>{beforeList}</View>
        ) : null}

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : sections ? (
          <SectionList
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            sections={sections}
            keyExtractor={keyExtractor}
            renderSectionHeader={
              renderSectionHeader
                ? (info) => (
                    <View style={styles.sectionHeaderGap}>
                      {renderSectionHeader(info)}
                    </View>
                  )
                : undefined
            }
            ListEmptyComponent={emptyComponent}
            ListHeaderComponent={headerComponent}
            renderItem={({ item }) => renderRow(item)}
          />
        ) : (
          <FlatList
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            data={data}
            keyExtractor={keyExtractor}
            ListEmptyComponent={emptyComponent}
            ListHeaderComponent={headerComponent}
            renderItem={({ item }) => renderRow(item)}
          />
        )}

        <BottomBar
          onLeftPress={onNavigateHome || (() => navigation.navigate("Main"))}
          onRightPress={onNavigateMenu || (() => navigation.navigate("Menu"))}
          showAddButton={Boolean(addScreen || onAdd)}
          renderAddContent={
            addIcon
              ? () =>
                  addIcon.startsWith("mci:") ? (
                    <MaterialCommunityIcons
                      name={addIcon.slice(4)}
                      size={32}
                      color="#FFFFFF"
                    />
                  ) : (
                    // Same size as BottomBar's default "+".
                    <Icon name={addIcon} size={33} color="#FFFFFF" />
                  )
              : undefined
          }
          onAddPress={() =>
            onAdd
              ? onAdd()
              : addScreen && navigation.navigate(addScreen, addParams)
          }
        />
      </View>
    </View>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: c.background,
    },
    pageContainer: {
      ...standardScreenContainer,
      backgroundColor: c.background,
      paddingBottom: 0,
    },
    header: {
      ...standardScreenHeader,
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: 17,
      fontWeight: "600",
      textAlign: "center",
      flex: 1,
    },
    headerSpacer: {
      width: 44,
    },
    filterRow: {
      flexDirection: "row",
      // Between two chips, the same gap as between two cards.
      gap: ROW_GAP,
      marginBottom: ROW_GAP,
    },
    filterChip: {
      paddingHorizontal: 16,
      height: 36,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceMuted,
    },
    filterChipActive: {
      backgroundColor: "#0785F4",
    },
    filterText: {
      color: c.textPrimary,
      fontSize: 14,
    },
    filterTextActive: {
      color: "#FFFFFF",
      fontWeight: "600",
    },
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    list: {
      flex: 1,
      width: "100%",
    },
    listContent: {
      paddingBottom: layout.listBottom,
    },
    beforeListGap: {
      marginBottom: ROW_GAP,
    },
    // ONE gap for the whole app's lists: between two cards, under the list
    // header, and above and below a section heading. Anything that sets its
    // own margin on a card makes the screen look hand-assembled.
    rowGap: {
      marginBottom: ROW_GAP,
    },
    // Only a bottom gap: the card above it already leaves ROW_GAP under
    // itself, and the controls above the first heading leave the same. A top
    // margin here stacked with those and doubled the space.
    //
    // The page colour behind it matters: a section heading sticks to the top
    // while its group scrolls, and a transparent one let the cards run
    // through the text.
    sectionHeaderGap: {
      marginBottom: ROW_GAP,
      paddingTop: space.xs,
      paddingBottom: space.xs,
      backgroundColor: c.background,
    },
    listHeaderWrap: {
      marginBottom: ROW_GAP,
    },
    // Red slab revealed behind a swiped card.
    swipeDeleteAction: {
      backgroundColor: "#FF3B30",
      width: 92,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 8,
      marginBottom: ROW_GAP,
    },
    swipeDeleteText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "600",
      marginTop: 4,
    },
    emptyState: {
      paddingVertical: 48,
      paddingHorizontal: 24,
      alignItems: "center",
    },
    emptyTitle: {
      fontSize: 15,
      color: c.textMuted,
      textAlign: "center",
    },
    emptySubtitle: {
      marginTop: space.xs,
      fontSize: 14,
      color: c.textMuted,
      textAlign: "center",
    },
  });

export default EntityListScreen;
