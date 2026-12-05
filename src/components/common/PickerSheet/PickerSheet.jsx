import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../theme/ThemeContext";
import { layout } from "../../../theme/spacing";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Button } from "../ui/Button";
import { SearchField } from "../ui/SearchField";
import { EmptyState } from "../ui/EmptyState";
import { Loader } from "../ui/Loader";

// Search shows only once a list is long enough to scan; a field above three
// rows is noise.
const SEARCH_MIN_ITEMS = 6;

// Plain option above the list («Alla order», «Ingen order», «Alla
// anställda»…): the same row as the FilterSelector sheet.
export function PickerTopRow({ label, selected, onPress, testID }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  return (
    <TouchableOpacity
      style={styles.topRow}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      testID={testID}
    >
      <Text style={styles.topRowText} numberOfLines={1}>
        {label}
      </Text>
      {selected ? (
        <Icon name="check" size={18} color={theme.colors.primary} />
      ) : null}
    </TouchableOpacity>
  );
}

// THE picker list (owner 05.12: one picker for orders, people and tools):
// search field + optional top row + the rows. ProjectPicker / PeoplePicker /
// ToolPicker give the rows; a screen can also render it full-height.
export function PickerList({
  items,
  keyOf,
  renderRow,
  searchOf,
  searchPlaceholder,
  emptyText,
  loading = false,
  topRow,
  // Rows with their own bottom margin (PersonListItem) pass 0.
  rowGap = layout.betweenCards,
  extraData,
  // Changing it clears the search (the sheet passes `visible`).
  resetKey,
  // Server search (articles): called with the typed text; the field then
  // shows always, however short the first page is.
  onSearch,
  style,
  contentContainerStyle,
  testID,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setQuery("");
  }, [resetKey]);

  const handleQuery = (text) => {
    setQuery(text);
    onSearch?.(text);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      (searchOf(item) || [])
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [items, query, searchOf]);

  return (
    <View style={[styles.list, style]}>
      {onSearch || items.length > SEARCH_MIN_ITEMS ? (
        <SearchField
          value={query}
          onChangeText={handleQuery}
          placeholder={searchPlaceholder}
          testID={testID ? `${testID}-search` : undefined}
        />
      ) : null}

      {loading ? (
        <Loader inline style={styles.loader} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(keyOf(item))}
          renderItem={({ item }) => renderRow(item)}
          extraData={extraData}
          // The top row is a choice, not a match: hide it while searching.
          ListHeaderComponent={topRow && !query.trim() ? topRow : null}
          ListEmptyComponent={<EmptyState title={emptyText} />}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={styles.flatList}
          contentContainerStyle={[{ gap: rowGap }, contentContainerStyle]}
          testID={testID ? `${testID}-list` : undefined}
        />
      )}
    </View>
  );
}

// THE picker sheet: BottomSheet + PickerList, and «Klar» when several can be
// chosen (`onDone`). A tap on a row in single mode is the whole choice.
export function PickerSheet({
  visible,
  onClose,
  title,
  onDone,
  testID,
  ...listProps
}) {
  const { t } = useTranslation();
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      testID={testID}
    >
      <PickerList {...listProps} resetKey={visible} testID={testID} />
      {onDone ? <Button title={t("common.done")} onPress={onDone} /> : null}
    </BottomSheet>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    list: {
      flexShrink: 1,
      gap: layout.betweenCards,
    },
    flatList: {
      flexGrow: 0,
      flexShrink: 1,
    },
    loader: {
      paddingVertical: 30,
    },
    topRow: {
      minHeight: 52,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    topRowText: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 16,
    },
  });

export default PickerSheet;
