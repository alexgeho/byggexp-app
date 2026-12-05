import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";

// The pay lines of the day card — Restid, Bil, OB, Traktamente — shared by
// Arbetspass and Dagens rapport (owner 05.12: one control for the same
// thing). Styles: the Arbetspass day card (ShiftsScreen.styles dayEntry*).

// One pay line of the day card with − / + (OB, Traktamente).
export function DayStepRow({
  styles,
  label,
  value,
  valueStyle,
  onStep,
  step,
  semiBoldFontFamily,
}) {
  return (
    <View style={styles.dayEntryOvertimeRow}>
      <Text style={styles.dayEntryLabel}>{label}</Text>
      <View style={styles.dayEntryStepper}>
        <TouchableOpacity
          style={styles.dayEntryStep}
          onPress={() => onStep(-step)}
          activeOpacity={0.7}
          accessibilityLabel={`${label} −`}
        >
          <Icon name="minus" size={18} color={styles.weekNavIcon?.color} />
        </TouchableOpacity>
        <Text
          style={[
            styles.dayEntryStepValue,
            valueStyle,
            { fontFamily: semiBoldFontFamily },
          ]}
        >
          {value}
        </Text>
        <TouchableOpacity
          style={styles.dayEntryStep}
          onPress={() => onStep(step)}
          activeOpacity={0.7}
          accessibilityLabel={`${label} +`}
        >
          <Icon name="plus" size={18} color={styles.weekNavIcon?.color} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// A typed pay line like Arbetstimmar: ✎ focuses the number, typed in place
// (Restid, Bil). On the right ↺ copies the last trip's value (always there
// once a trip exists, so both rows look the same); saving is the one ✓ above.
// Shared by Arbetspass and Dagens rapport (owner 05.12: one control).
export function DayInputRow({
  styles,
  t,
  semiBoldFontFamily,
  label,
  value,
  decimal,
  onChange,
  copyValue,
  onCopy,
  readOnly = false,
}) {
  const inputRef = React.useRef(null);
  const shown = value ? String(value).replace(".", ",") : "";
  // Read-only (km of a day with trips = their sum, edited in Dagens rapport):
  // the same row, the value as text, the edit and copy slots kept empty so
  // the columns don't move.
  if (readOnly) {
    return (
      <View style={styles.dayEntryOvertimeRow}>
        <Text style={styles.dayEntryLabel}>{label}</Text>
        <View style={styles.dayEntryStepper}>
          <View style={styles.dayEntryStepSlot} />
          <View style={styles.dayEntryHoursCell}>
            <Text
              testID="day-entry-readonly-value"
              style={[
                styles.dayEntryHoursInput,
                { fontFamily: semiBoldFontFamily },
              ]}
            >
              {shown || "0"}
            </Text>
          </View>
          <View style={styles.dayEntryStepSlot} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.dayEntryOvertimeRow}>
      <Text style={styles.dayEntryLabel}>{label}</Text>
      <View style={styles.dayEntryStepper}>
        <TouchableOpacity
          style={styles.dayEntryStep}
          onPress={() => inputRef.current?.focus()}
          activeOpacity={0.7}
          accessibilityLabel={`${label} ${t("shifts.editHours")}`}
        >
          <Icon name="edit-2" size={16} color={styles.weekNavIcon?.color} />
        </TouchableOpacity>
        <View style={styles.dayEntryHoursCell}>
          <TextInput
            ref={inputRef}
            style={[
              styles.dayEntryHoursInput,
              { fontFamily: semiBoldFontFamily },
            ]}
            defaultValue={shown}
            onChangeText={(text) => {
              const clean = text.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, "");
              onChange(parseFloat(clean.replace(",", ".")) || 0);
            }}
            keyboardType={decimal ? "decimal-pad" : "number-pad"}
            selectTextOnFocus
            placeholder="0"
            placeholderTextColor={styles.dayEntryHint?.color}
          />
        </View>
        {onCopy ? (
          // Always there; grey and inert until an earlier trip has a value.
          <TouchableOpacity
            style={styles.dayEntryStep}
            onPress={() => onCopy(copyValue)}
            disabled={copyValue == null}
            activeOpacity={0.7}
            accessibilityLabel={`${label}: ${t("shifts.sameAsLast")}`}
          >
            <Icon
              name="rotate-ccw"
              size={16}
              color={
                copyValue == null
                  ? styles.dayEntryHint?.color
                  : styles.weekNavIcon?.color
              }
            />
          </TouchableOpacity>
        ) : (
          <View style={styles.dayEntryStepSlot} />
        )}
      </View>
    </View>
  );
}

// Traktamente stepped like the other pay lines: none → half → full.
const PER_DIEM_STEPS = ["none", "half", "full"];
const PER_DIEM_VALUE = { none: "0", half: "½", full: "1" };

// «Traktamente 0 / ½ / 1» with − / +. Shared by Arbetspass and Dagens
// rapport (owner 05.12: one control for the same thing).
export function DayPerDiemRow({
  styles,
  t,
  semiBoldFontFamily,
  value,
  onChange,
}) {
  return (
    <DayStepRow
      styles={styles}
      semiBoldFontFamily={semiBoldFontFamily}
      label={t("dayReport.perDiem")}
      value={PER_DIEM_VALUE[value] || "0"}
      valueStyle={styles.dayEntryStepValuePlain}
      step={1}
      onStep={(delta) => {
        const at = PER_DIEM_STEPS.indexOf(value || "none");
        const next = PER_DIEM_STEPS[at + delta];
        if (next) onChange(next);
      }}
    />
  );
}
