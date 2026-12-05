import React, { useEffect, useState } from "react";
import { Platform } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../theme/ThemeContext";
import {
  formatYmd,
  formatYmdTime,
  getDateLocale,
} from "../../../utils/dateLocale";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { FieldRow } from "../FieldRow/FieldRow";
import { Button } from "../ui/Button";

const IS_IOS = Platform.OS === "ios";

const toDate = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// THE calendar of the app (owner 05.12: one way to choose a date). iOS: the
// month calendar inline (never the wheel, §7); with `mode="datetime"` the
// time sits under it. Android has no inline calendar: the system calendar
// dialog, then the clock for `datetime`.
export function DateCalendar({
  value,
  onChange,
  mode = "date",
  minimumDate,
  maximumDate,
  minuteInterval,
}) {
  const { theme } = useTheme();
  return (
    <DateTimePicker
      value={value}
      mode={mode}
      display="inline"
      locale={getDateLocale()}
      // The native picker follows the phone's appearance, not the app's.
      themeVariant={theme.content.scheme}
      accentColor={theme.colors.primary}
      minimumDate={minimumDate}
      maximumDate={maximumDate}
      minuteInterval={minuteInterval}
      onChange={(_event, date) => date && onChange(date)}
    />
  );
}

// Android: the system dialogs — the date, then (datetime) the time.
function AndroidDialogs({
  visible,
  value,
  mode,
  minimumDate,
  maximumDate,
  minuteInterval,
  onPick,
  onClose,
}) {
  const [step, setStep] = useState(null);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (visible) {
      setDraft(value);
      setStep("date");
    } else {
      setStep(null);
    }
    // Opening is the trigger; the value is read as it was then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  if (!step) return null;
  return (
    <DateTimePicker
      value={draft}
      mode={step}
      display="default"
      minimumDate={step === "date" ? minimumDate : undefined}
      maximumDate={step === "date" ? maximumDate : undefined}
      minuteInterval={minuteInterval}
      onChange={(event, date) => {
        if (event.type === "dismissed" || !date) {
          setStep(null);
          onClose();
          return;
        }
        if (step === "date" && mode === "datetime") {
          const next = new Date(date);
          next.setHours(draft.getHours(), draft.getMinutes(), 0, 0);
          setDraft(next);
          setStep("time");
          return;
        }
        let picked = date;
        if (step === "time") {
          picked = new Date(draft);
          picked.setHours(date.getHours(), date.getMinutes(), 0, 0);
        }
        setStep(null);
        onPick(picked);
        onClose();
      }}
    />
  );
}

// THE date window: a bottom sheet with the calendar. A date is one tap — the
// day chosen is the answer and the sheet closes; date + time keeps «Klar».
export function DatePickerSheet({
  visible,
  title,
  value,
  onChange,
  onClose,
  mode = "date",
  minimumDate,
  maximumDate,
  minuteInterval,
}) {
  const { t } = useTranslation();
  const initial = toDate(value) || new Date();
  const [draft, setDraft] = useState(initial);

  useEffect(() => {
    if (visible) setDraft(toDate(value) || new Date());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!IS_IOS) {
    return (
      <AndroidDialogs
        visible={visible}
        value={initial}
        mode={mode}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        minuteInterval={minuteInterval}
        onPick={onChange}
        onClose={onClose}
      />
    );
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <DateCalendar
        value={draft}
        mode={mode}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        minuteInterval={minuteInterval}
        onChange={(date) => {
          if (mode === "date") {
            onChange(date);
            onClose();
            return;
          }
          setDraft(date);
        }}
      />
      {mode === "date" ? null : (
        <Button
          title={t("common.done")}
          onPress={() => {
            onChange(draft);
            onClose();
          }}
        />
      )}
    </BottomSheet>
  );
}

// THE date field of every form: a FieldRow (floating label, the value as
// 2026-11-23 / 2026-11-23 14:30) that opens DatePickerSheet. `value` is a
// Date or an ISO string; `onChange` gets a Date.
export function DateField({
  label,
  value,
  onChange,
  mode = "date",
  minimumDate,
  maximumDate,
  minuteInterval,
  isLast = false,
  icon,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const shown = mode === "date" ? formatYmd(value) : formatYmdTime(value);
  return (
    <>
      <FieldRow
        variant={disabled ? "readonly" : "select"}
        floating
        icon={icon}
        label={label}
        value={shown}
        onPress={disabled ? undefined : () => setOpen(true)}
        isLast={isLast}
      />
      <DatePickerSheet
        visible={open}
        title={label}
        value={value}
        mode={mode}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        minuteInterval={minuteInterval}
        onChange={onChange}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

export default DateField;
