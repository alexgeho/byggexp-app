import { useState, useEffect, useMemo } from "react";
import { getDateLocale, formatYmd } from "../../../utils/dateLocale";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
} from "react-native";
import { useTranslation } from "react-i18next";
import DateTimePicker from "@react-native-community/datetimepicker";
import Icon from "react-native-vector-icons/Feather";
import { AppIcon } from "../../../components/common/AppIcon";
import { BottomSheet } from "../../../components/common/BottomSheet/BottomSheet";
import { ProjectPicker } from "../../../components/common/ProjectPicker/ProjectPicker";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { createStyles } from "./CreateTaskScreen.styles";
import { useTheme } from "../../../theme/ThemeContext";
import { onDark } from "../../../theme/colorUtils";

const useThemedStyles = () => {
  const { theme } = useTheme();
  return useMemo(() => createStyles(theme.content), [theme.content]);
};

const DATETIME_PICKER_DISPLAY = Platform.OS === "ios" ? "inline" : "default";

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

const formatScheduleTime = (date) =>
  date.toLocaleTimeString(getDateLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

export const DateTimeFieldModal = ({
  visible,
  title,
  value,
  onChange,
  onClose,
}) => {
  const { t } = useTranslation();
  const styles = useThemedStyles();
  const [draftDate, setDraftDate] = useState(value || new Date());

  useEffect(() => {
    if (visible) {
      setDraftDate(value || new Date());
    }
  }, [visible, value]);

  const handleDone = () => {
    onChange(draftDate);
    onClose();
  };

  const handleDateChange = (_event, date) => {
    if (!date) {
      return;
    }

    if (Platform.OS === "android") {
      setDraftDate((previousDate) => {
        const nextDate = new Date(date);
        nextDate.setHours(
          previousDate.getHours(),
          previousDate.getMinutes(),
          0,
          0,
        );
        return nextDate;
      });
      return;
    }

    setDraftDate(date);
  };

  const handleTimeChange = (_event, date) => {
    if (!date) {
      return;
    }

    setDraftDate((previousDate) => {
      const nextDate = new Date(previousDate);
      nextDate.setHours(date.getHours(), date.getMinutes(), 0, 0);
      return nextDate;
    });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {Platform.OS === "android" ? (
        <>
          <DateTimePicker
            value={draftDate}
            mode="date"
            display="calendar"
            onChange={handleDateChange}
          />
          <DateTimePicker
            value={draftDate}
            mode="time"
            display="clock"
            onChange={handleTimeChange}
          />
        </>
      ) : (
        <DateTimePicker
          value={draftDate}
          mode="datetime"
          display={DATETIME_PICKER_DISPLAY}
          onChange={(_event, date) => {
            if (date) {
              setDraftDate(date);
            }
          }}
        />
      )}
      <TouchableOpacity
        style={styles.sheetDoneButton}
        activeOpacity={0.85}
        onPress={handleDone}
      >
        <Icon name="check" size={18} color="#FFFFFF" />
        <Text style={styles.sheetDoneButtonText}>{t("common.done")}</Text>
      </TouchableOpacity>
    </BottomSheet>
  );
};

export const ScheduleDateRow = ({ label, value, onPress, isLast = false }) => {
  const { t } = useTranslation();
  const styles = useThemedStyles();
  return (
    <View style={[styles.scheduleRow, isLast && styles.groupRowLast]}>
      <Text style={styles.scheduleLabel}>{label}</Text>
      <View style={styles.dateChips}>
        <TouchableOpacity
          style={styles.dateChip}
          onPress={onPress}
          activeOpacity={0.85}
        >
          <Text
            style={[styles.dateChipText, !value && styles.dateChipPlaceholder]}
          >
            {value ? formatScheduleDate(value) : t("createTask.selectDate")}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.dateChip}
          onPress={onPress}
          activeOpacity={0.85}
        >
          <Text
            style={[styles.dateChipText, !value && styles.dateChipPlaceholder]}
          >
            {value ? formatScheduleTime(value) : t("createTask.selectTime")}
          </Text>
        </TouchableOpacity>
      </View>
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
