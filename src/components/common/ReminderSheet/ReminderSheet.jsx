import React, { useEffect, useMemo, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../theme/ThemeContext";
import { formatYmdTime } from "../../../utils/dateLocale";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { DateCalendar, DatePickerSheet } from "../DateField/DateField";
import { PillRow } from "../ui/Pills";

// Repeat cadences, same set the admin panel's task-reminder popover offers.
// 0 = a single ping at the chosen time; the rest re-nag every N minutes until
// the task is done. A note only ever takes the one-shot.
const REMINDER_INTERVALS = [0, 15, 30, 60];

const nextWholeHour = () => {
  const date = new Date();
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  return date;
};

// Shared "remind me" sheet: pick a moment, optionally a repeat cadence, save or
// clear. Used by the bell on a task row and on a note.
export function ReminderSheet({
  visible,
  value,
  intervalMinutes = 0,
  showRepeat = false,
  onSave,
  onClear,
  onClose,
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(
    () => createStyles(theme.content, theme.colors.primary),
    [theme.content, theme.colors.primary],
  );

  const [when, setWhen] = useState(() => value || nextWholeHour());
  const [interval, setInterval] = useState(intervalMinutes);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (visible) {
      setWhen(value || nextWholeHour());
      setInterval(intervalMinutes);
      setPicking(false);
    }
  }, [visible, value, intervalMinutes]);

  const intervalLabel = (minutes) =>
    minutes === 0
      ? t("reminder.once")
      : minutes < 60
        ? t("reminder.everyMinutes", { count: minutes })
        : t("reminder.everyHour");

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t("reminder.title")}
    >
      {/* The app's one calendar (DateField); Android: the value, tapped
          for the system date → time dialogs. */}
      {Platform.OS === "ios" ? (
        <DateCalendar
          value={when}
          mode="datetime"
          onChange={setWhen}
          minimumDate={new Date()}
        />
      ) : (
        <>
          <TouchableOpacity
            style={styles.androidField}
            onPress={() => setPicking(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.androidValue}>{formatYmdTime(when)}</Text>
          </TouchableOpacity>
          <DatePickerSheet
            visible={picking}
            mode="datetime"
            value={when}
            onChange={setWhen}
            minimumDate={new Date()}
            onClose={() => setPicking(false)}
          />
        </>
      )}

      {showRepeat ? (
        <PillRow
          value={interval}
          onChange={setInterval}
          options={REMINDER_INTERVALS.map((minutes) => ({
            value: minutes,
            label: intervalLabel(minutes),
          }))}
        />
      ) : null}

      <View style={styles.actions}>
        {onClear ? (
          <TouchableOpacity onPress={onClear} activeOpacity={0.8}>
            <Text style={styles.clearText}>{t("reminder.clear")}</Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        <TouchableOpacity
          style={styles.saveButton}
          onPress={() => onSave({ when, intervalMinutes: interval })}
          activeOpacity={0.85}
        >
          <Text style={styles.saveText}>{t("common.save")}</Text>
        </TouchableOpacity>
      </View>
    </BottomSheet>
  );
}

const createStyles = (c, primary) =>
  StyleSheet.create({
    androidField: {
      minHeight: 48,
      borderRadius: 14,
      paddingHorizontal: 14,
      justifyContent: "center",
      backgroundColor: c.inputSurface,
    },
    androidValue: {
      color: c.textPrimary,
      fontSize: 16,
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    clearText: {
      color: "#FF3B30",
      fontSize: 15,
    },
    saveButton: {
      backgroundColor: primary,
      borderRadius: 14,
      paddingHorizontal: 20,
      paddingVertical: 10,
    },
    saveText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "600",
    },
  });

export default ReminderSheet;
