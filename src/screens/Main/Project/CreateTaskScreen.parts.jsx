import { useMemo } from "react";
import { formatYmd, formatYmdTime } from "../../../utils/dateLocale";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../../../components/common/AppIcon";
import { BottomSheet } from "../../../components/common/BottomSheet/BottomSheet";
import { ProjectPicker } from "../../../components/common/ProjectPicker/ProjectPicker";
import { Pill } from "../../../components/common/ui/Pills";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { createStyles } from "./CreateTaskScreen.styles";
import { useTheme } from "../../../theme/ThemeContext";
import { onDark } from "../../../theme/colorUtils";

const useThemedStyles = () => {
  const { theme } = useTheme();
  return useMemo(
    () => createStyles(theme.content, theme.colors.primary),
    [theme.content, theme.colors.primary],
  );
};

export const FieldIcon = ({ library = "feather", name, size = 20, color }) => {
  // Without an explicit colour the glyph takes the theme's text colour; it
  // used to be a fixed navy that vanished into the dark theme.
  const { theme } = useTheme();
  const tint =
    color || onDark(theme.content, theme.content.textPrimary, "#052D50");
  // iOS-style: no filled badge behind the glyph, so a white glyph would vanish —
  // render it in systemBlue instead, and keep glyphs at a readable size.
  const isWhite = /^#f{3}$|^#f{6}$/i.test(String(tint).replace(/\s/g, ""));
  const resolved = isWhite ? "#007AFF" : tint;
  // Row glyphs are one size everywhere (design system: 22).
  const s = 22;
  if (library === "material-community") {
    return <MaterialCommunityIcons name={name} size={s} color={resolved} />;
  }

  return <AppIcon name={name} size={s} color={resolved} strokeWidth={1.5} />;
};

// isImageDocument / getDocumentTypeMeta now live in utils/documentPreview
// (shared, DRY).

export const SectionLabel = () => null;

export const GroupCard = ({ children }) => {
  const styles = useThemedStyles();
  return <View style={styles.groupCard}>{children}</View>;
};

export const GroupRow = ({ children, isLast = false }) => {
  const styles = useThemedStyles();
  return (
    <View style={[styles.groupRow, isLast && styles.groupRowLast]}>
      {children}
    </View>
  );
};

const formatScheduleDate = (date) => formatYmd(date);

// "14:30" — the time half of formatYmdTime.
const formatScheduleTime = (date) => formatYmdTime(date).slice(11);

// Start / end of a task: label + date and time as the shared Pill (40 high,
// the chip of every row). Editable rows open DatePickerSheet (`onPress`);
// without `onPress` the pills are read-only, and an empty value shows
// `emptyText`.
export const ScheduleDateRow = ({
  label,
  value,
  onPress,
  emptyText,
  isLast = false,
}) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useThemedStyles();
  const date = parseDraftDate(value);
  const placeholderColor = date ? undefined : theme.content.textMuted;
  return (
    <View style={[styles.scheduleRow, isLast && styles.groupRowLast]}>
      <Text style={styles.scheduleLabel}>{label}</Text>
      {!date && !onPress ? (
        <Text style={styles.scheduleLabel}>{emptyText}</Text>
      ) : (
        <View style={styles.dateChips}>
          <Pill
            label={date ? formatScheduleDate(date) : t("createTask.selectDate")}
            color={placeholderColor}
            onPress={onPress}
            disabled={!onPress}
          />
          <Pill
            label={date ? formatScheduleTime(date) : t("createTask.selectTime")}
            color={placeholderColor}
            onPress={onPress}
            disabled={!onPress}
          />
        </View>
      )}
    </View>
  );
};

export const getProjectId = (project) => project?._id || project?.id;

export const getUserId = (user) => user?._id || user?.id;

export const parseDraftDate = (date) => {
  if (!date) {
    return null;
  }

  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
};

// Kept for TaskScreen until it imports ProjectPicker itself.
export const ProjectPickerModal = ({
  visible,
  projects,
  selectedProjectId,
  onSelect,
  onClose,
}) => {
  const { t } = useTranslation();
  return (
    <ProjectPicker
      visible={visible}
      title={t("createTask.selectProjectTitle")}
      projects={projects}
      selectedId={selectedProjectId}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
};

// Single-choice sheet used by the Prioritet / Upprepa rows — the same
// BottomSheet as Notifications, with its radio on the right.
export const OptionPickerModal = ({
  visible,
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
}) => {
  const styles = useThemedStyles();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <ScrollView
        style={styles.projectPickerList}
        contentContainerStyle={styles.projectPickerListContent}
      >
        {options.map((option) => {
          const isSelected = option.value === selectedValue;
          return (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.projectPickerItem,
                isSelected && styles.projectPickerItemSelected,
              ]}
              activeOpacity={0.85}
              onPress={() => onSelect(option.value)}
            >
              <Text style={styles.projectPickerItemTitle}>{option.label}</Text>
              <View
                style={[
                  styles.radioOuter,
                  isSelected && styles.radioOuterSelected,
                ]}
              >
                {isSelected ? <View style={styles.radioInner} /> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
};
