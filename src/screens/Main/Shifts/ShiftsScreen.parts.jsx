import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { BottomSheet } from "../../../components/common/BottomSheet/BottomSheet";
import { PeriodTabs } from "../../../components/common/PeriodTabs/PeriodTabs";
import { PeoplePicker } from "../../../components/common/PeoplePicker/PeoplePicker";
import { ProjectFilterSelector } from "../../../components/common/ProjectFilterSelector/ProjectFilterSelector";
import { ProjectPicker } from "../../../components/common/ProjectPicker/ProjectPicker";

import {
  formatDurationCompact,
  formatDurationShort,
  formatMonthLabel,
  formatMonthShort,
} from "../../../utils/shifts";
import {
  addDaysToKey,
  getISOWeekNumber,
  monthKeyOf,
  weekDateKeys,
  weekStartKey,
} from "../../../utils/shiftsCalendar";

// Presentational sub-components split out of ShiftsScreen to keep that file
// smaller. Each is self-contained: it receives the themed `styles` object and
// `t` from the parent, so it does no data-fetching or theming of its own.

// Admin filter: pick which employees the calendar/export is scoped to.
// The shared PeoplePicker; «Alla anställda» clears the choice.
export function EmployeePickerModal({
  visible,
  employees,
  filterWorkerIds,
  setFilterWorkerIds,
  onClose,
  t,
}) {
  const toggle = (person) => {
    if (!person) {
      setFilterWorkerIds([]);
      return;
    }
    const id = String(person._id || person.id);
    setFilterWorkerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };
  return (
    <PeoplePicker
      visible={visible}
      onClose={onClose}
      title={t("shifts.selectEmployees")}
      people={employees}
      multiple
      selectedIds={filterWorkerIds}
      noneLabel={t("shifts.allEmployees")}
      onSelect={toggle}
    />
  );
}

// Log/edit manual hours for a shift, or add hours to a specific date. Shows a
// project picker only in the add-to-date flow; a plain hours+minutes entry
// otherwise. All state and the save/clear actions are owned by the parent.
export function ManualHoursModal({
  manualHoursShift,
  manualDateEntry,
  onClose,
  projects,
  manualProjectId,
  setManualProjectId,
  manualHours,
  setManualHours,
  savingManualHours,
  onSave,
  onClear,
  styles,
  t,
}) {
  // A bottom sheet, not a centred dialog: it lifts with the number pad, so
  // every action stays reachable. One decimal field replaces the h + min pair,
  // because hours are what gets reported and paid.
  return (
    <BottomSheet
      visible={Boolean(manualHoursShift) || Boolean(manualDateEntry)}
      onClose={onClose}
      title={t("shifts.manualHoursTitle")}
    >
      <Text style={styles.manualSheetHint}>
        {manualDateEntry ? manualDateEntry.date : t("shifts.manualHoursHint")}
      </Text>

      {manualDateEntry ? (
        <View>
          <Text style={styles.manualProjectLabel}>
            {t("createTask.projectLabel")}
          </Text>
          {projects.length === 0 ? (
            <Text style={styles.manualProjectEmpty}>
              {t("shifts.manualHoursNoProject")}
            </Text>
          ) : (
            // The shared order field + picker sheet.
            <ProjectFilterSelector
              projects={projects}
              selectedProjectId={manualProjectId}
              onSelect={setManualProjectId}
              allOption={false}
              placeholder={t("createTask.selectProject")}
            />
          )}
        </View>
      ) : null}

      <View style={styles.manualHoursRow}>
        <TextInput
          style={styles.manualHoursBigInput}
          value={manualHours}
          onChangeText={(text) =>
            // A comma and a dot mean the same thing to a person.
            setManualHours(text.replace(/[^0-9.,]/g, "").slice(0, 5))
          }
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor="#9BB0C1"
          autoFocus
        />
        <Text style={styles.manualHoursBigUnit}>{t("shifts.unitHour")}</Text>
      </View>

      <TouchableOpacity
        style={[
          styles.manualSheetSave,
          savingManualHours && styles.exportMainButtonDisabled,
        ]}
        onPress={onSave}
        disabled={savingManualHours}
      >
        {savingManualHours ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.datePickerButtonText}>{t("common.save")}</Text>
        )}
      </TouchableOpacity>

      <View style={styles.manualSheetFooter}>
        <TouchableOpacity onPress={onClose} disabled={savingManualHours}>
          <Text style={styles.manualHoursCancelText}>{t("common.cancel")}</Text>
        </TouchableOpacity>

        {manualHoursShift?.manualDurationMs ? (
          <TouchableOpacity onPress={onClear} disabled={savingManualHours}>
            <Text style={styles.manualHoursClearText}>
              {t("shifts.manualHoursClear")}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </BottomSheet>
  );
}

// "Which project are these hours for?" — shown when the worker saves typed
// days but has several projects and none chosen. A tap saves straight away.
export function ProjectPickModal({ visible, projects, onPick, onClose, t }) {
  return (
    <ProjectPicker
      visible={visible}
      onClose={onClose}
      title={t("shifts.manualPickProjectTitle")}
      projects={projects}
      onSelect={onPick}
    />
  );
}

// Export bottom sheet: pick PDF/Excel, then export the selected period.
export function ExportSheet({
  visible,
  onClose,
  selectedExportType,
  setSelectedExportType,
  exporting,
  onExport,
  styles,
  t,
  // One export sheet for Arbetspass and Körjournal (owner 05.12): only the
  // title differs.
  title,
}) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title || t("shifts.exportTitle")}
    >
      <PeriodTabs
        value={selectedExportType}
        onChange={setSelectedExportType}
        testIDPrefix="shifts-export"
        options={[
          { value: "pdf", label: "PDF" },
          { value: "excel", label: "Excel" },
        ]}
      />

      <TouchableOpacity
        style={[
          styles.exportMainButton,
          exporting && styles.exportMainButtonDisabled,
        ]}
        onPress={onExport}
        disabled={exporting}
      >
        {exporting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.exportMainButtonText}>
            {/* Just «Exportera»: the period is the one on the page
                (owner 05.12: no duplicates). */}
            {t("shifts.exportRun")}
          </Text>
        )}
      </TouchableOpacity>
    </BottomSheet>
  );
}

// Planned / Manual / GPS segmented toggle — picks which hours source drives
// the numbers and their colour.
export function HoursSourceToggle({ sources, hoursSource, setHoursSource, t }) {
  // The same switch as Vecka · Månad · Anpassad (owner 04.12).
  return (
    // 10 below, the same as between the order picker and the card.
    <View style={{ marginBottom: 10 }}>
      <PeriodTabs
        value={hoursSource}
        onChange={setHoursSource}
        testIDPrefix="shifts-source"
        onPage
        options={sources.map((s) => ({
          value: s.key,
          label: t(
            `shifts.hoursSource${s.key.charAt(0).toUpperCase()}${s.key.slice(1)}`,
            { defaultValue: s.label },
          ),
        }))}
      />
    </View>
  );
}

// Two-stat summary card under the day: the week's total on the left and the
// month's on the right; while days are picked for export, their total and
// count instead, with a clear button.
export function SelectionSummary({
  heroValueMs,
  weekValueMs,
  weekOvertimeMs,
  weekLabel,
  monthLabel,
  selectedDates,
  selectionSummary,
  onClearSelection,
  styles,
  regularFontFamily,
  t,
  // Körjournal shows km in the same card (owner 04.12): its own formatter.
  formatValue = formatDurationCompact,
}) {
  const hasSelection = selectedDates.length > 0;
  return (
    <View style={styles.selectionSummaryCard}>
      <View style={styles.selectionSummaryStat}>
        <Text
          style={[
            styles.selectionSummaryValue,
            { fontFamily: regularFontFamily },
          ]}
        >
          {formatValue(hasSelection ? heroValueMs : weekValueMs)}
        </Text>
        <Text style={styles.selectionSummaryLabel}>
          {hasSelection ? t("shifts.selected") : weekLabel}
        </Text>
        {!hasSelection && weekOvertimeMs > 0 ? (
          <Text style={styles.selectionSummaryOvertime}>
            {t("shifts.ofWhichOvertime", {
              hours: formatDurationCompact(weekOvertimeMs),
            })}
          </Text>
        ) : null}
      </View>

      <View style={styles.selectionSummaryDivider} />

      <View style={styles.selectionSummaryStat}>
        <Text
          style={[
            styles.selectionSummaryValue,
            { fontFamily: regularFontFamily },
          ]}
        >
          {hasSelection
            ? t("shifts.dayCount", { count: selectionSummary?.dayCount || 0 })
            : formatValue(heroValueMs)}
        </Text>
        <Text style={styles.selectionSummaryLabel}>
          {hasSelection ? t("shifts.selected") : monthLabel}
        </Text>
      </View>

      {hasSelection ? (
        <TouchableOpacity
          style={styles.clearSelectionButton}
          onPress={onClearSelection}
          activeOpacity={0.85}
        >
          <Icon name="x" size={18} color="#698196" />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const CALENDAR_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const capitalize = (text) =>
  text ? text.charAt(0).toUpperCase() + text.slice(1) : "";

// The week view's controls, all in one card at the top: the month (tap opens a
// month grid), the week ‹ ›, the seven days and the chosen day ‹ ›. What
// happened on the day is shown below the card, never inside it.
// Hours are only loaded for one month at a time, so days of a week that spill
// into the neighbouring month are dimmed; tapping one moves to that month.
export function ShiftWeekPicker({
  styles,
  t,
  semiBoldFontFamily,
  focusedDate,
  todayDateKey,
  selectedMonth,
  maxMonthKey,
  weekdayLabels,
  dayMap,
  daySourceMs,
  sourceColor,
  hoursSource,
  pendingManual,
  dayOvertimeOf,
  selectMode,
  selectedDates,
  onDayPress,
  onFocusDate,
  onPickMonth,
  viewMode = "week",
  onChangeViewMode,
  periodLabel,
  onPickPeriod,
  // Körjournal reuses the calendar with km per day (owner 04.12): the day's
  // number is formatted here, and the hours bar is left out.
  formatValue = formatDurationShort,
  showBars = true,
}) {
  const [monthGridOpen, setMonthGridOpen] = React.useState(false);
  const [gridYear, setGridYear] = React.useState(() =>
    Number(focusedDate.slice(0, 4)),
  );
  const maxYear = Number(maxMonthKey.slice(0, 4));
  const weekKeys = weekDateKeys(focusedDate);
  const weekNumber = getISOWeekNumber(new Date(`${weekKeys[0]}T12:00:00`));
  const reachable = (dateKey) => monthKeyOf(dateKey) <= maxMonthKey;
  const step = (days) => {
    const next = addDaysToKey(focusedDate, days);
    return reachable(next) ? next : null;
  };
  const prevWeek = step(-7);
  const nextWeek = step(7);

  const toggleMonthGrid = () => {
    setGridYear(Number(focusedDate.slice(0, 4)));
    setMonthGridOpen((open) => !open);
  };

  const viewMonthKey = monthKeyOf(focusedDate);
  const shiftMonth = (delta) => {
    const [year, month] = viewMonthKey.split("-").map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return key <= maxMonthKey ? key : null;
  };
  const prevMonthKey = shiftMonth(-1);
  const nextMonthKey = shiftMonth(1);
  // Every week that touches the month, Monday first.
  const monthWeeks = [];
  for (
    let start = weekStartKey(`${viewMonthKey}-01`);
    monthKeyOf(start) <= viewMonthKey;
    start = addDaysToKey(start, 7)
  ) {
    monthWeeks.push(weekDateKeys(start));
  }

  const navButton = (target, icon, label, onGo = onFocusDate) => (
    <TouchableOpacity
      style={[styles.weekNavButton, !target && styles.weekNavButtonDisabled]}
      onPress={() => target && onGo(target)}
      disabled={!target}
      activeOpacity={0.85}
      accessibilityLabel={label}
    >
      <Icon name={icon} size={22} color={styles.navChevron?.color} />
    </TouchableOpacity>
  );

  const renderDay = (dateKey, columnIndex, compact) => {
    const inMonth = monthKeyOf(dateKey) === selectedMonth;
    const disabled = !reachable(dateKey) || (selectMode && !inMonth);
    const pendingHours = pendingManual[dateKey];
    const hasPending = hoursSource === "manual" && pendingHours != null;
    const displayMs = !inMonth
      ? 0
      : hasPending
        ? Math.round(pendingHours * 3600000)
        : daySourceMs(dayMap.get(dateKey), dateKey);
    const isOn = selectMode
      ? selectedDates.includes(dateKey)
      : dateKey === focusedDate;
    const isTodayCell = dateKey === todayDateKey;
    const overtime = inMonth ? dayOvertimeOf?.(dateKey) : null;

    return (
      <TouchableOpacity
        key={dateKey}
        style={[
          styles.weekDay,
          compact && styles.weekDayCompact,
          isOn && styles.weekDayOn,
          (!inMonth || disabled) && !isOn && styles.weekDayOut,
        ]}
        onPress={() => onDayPress(dateKey)}
        disabled={disabled}
        activeOpacity={0.85}
      >
        {hasPending ? <View style={styles.pendingDot} /> : null}
        {selectMode ? (
          <View style={[styles.calendarCheck, isOn && styles.calendarCheckOn]}>
            {isOn ? <Icon name="check" size={10} color="#FFFFFF" /> : null}
          </View>
        ) : null}
        {compact ? null : (
          <Text style={styles.weekDayName}>
            {(Array.isArray(weekdayLabels)
              ? weekdayLabels[columnIndex]
              : null) || CALENDAR_WEEKDAYS[columnIndex]}
          </Text>
        )}
        <Text
          style={[
            styles.weekDayNumber,
            compact && styles.weekDayNumberCompact,
            isTodayCell && styles.weekDayNumberToday,
          ]}
        >
          {Number(dateKey.slice(8))}
        </Text>
        <Text
          style={[
            styles.weekDayHours,
            displayMs > 0 ? { color: sourceColor } : styles.weekDayHoursEmpty,
          ]}
        >
          {displayMs > 0 ? formatValue(displayMs) : "–"}
        </Text>
        {/* Every day with hours gets its bar, not only days with övertid. */}
        {showBars && displayMs > 0 ? (
          <View style={styles.weekDayBarSlot} pointerEvents="none">
            <HoursBar
              styles={styles}
              totalMs={displayMs}
              overtimeMs={overtime?.overtimeMs || 0}
              obMs={overtime ? Number(dayMap.get(dateKey)?.obMs) || 0 : 0}
              pending={overtime?.pending}
            />
          </View>
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.weekCard}>
      {onChangeViewMode ? (
        <PeriodTabs
          value={viewMode}
          testIDPrefix="shifts-view"
          onChange={(mode) => {
            setMonthGridOpen(false);
            onChangeViewMode(mode);
          }}
        />
      ) : null}

      {viewMode === "custom" ? (
        <TouchableOpacity
          style={styles.periodPickButton}
          onPress={onPickPeriod}
          activeOpacity={0.85}
          testID="shifts-period-button"
        >
          <Text
            style={[styles.weekNavTitle, { fontFamily: semiBoldFontFamily }]}
          >
            {capitalize(periodLabel)}
          </Text>
          <Icon
            name="chevron-down"
            size={20}
            color={styles.navChevron?.color}
          />
        </TouchableOpacity>
      ) : viewMode === "month" ? (
        <View style={styles.weekNavRow}>
          {navButton(
            prevMonthKey,
            "chevron-left",
            "previous month",
            onPickMonth,
          )}
          <TouchableOpacity
            style={styles.weekNavTitleBox}
            onPress={toggleMonthGrid}
            activeOpacity={0.85}
            testID="shifts-month-button"
          >
            <View style={styles.monthTitleRow}>
              <Text
                style={[
                  styles.weekNavTitle,
                  { fontFamily: semiBoldFontFamily },
                ]}
              >
                {capitalize(formatMonthLabel(viewMonthKey))}
              </Text>
              <Icon
                name={monthGridOpen ? "chevron-up" : "chevron-down"}
                size={18}
                color={styles.navChevron?.color}
              />
            </View>
          </TouchableOpacity>
          {navButton(nextMonthKey, "chevron-right", "next month", onPickMonth)}
        </View>
      ) : null}

      {monthGridOpen ? (
        <View style={styles.monthGrid}>
          <View style={styles.monthGridYearRow}>
            <TouchableOpacity
              style={styles.monthGridYearButton}
              onPress={() => setGridYear((year) => year - 1)}
              activeOpacity={0.85}
            >
              <Icon
                name="chevron-left"
                size={20}
                color={styles.navChevron?.color}
              />
            </TouchableOpacity>
            <Text style={styles.monthGridYear}>{gridYear}</Text>
            <TouchableOpacity
              style={[
                styles.monthGridYearButton,
                gridYear >= maxYear && styles.weekNavButtonDisabled,
              ]}
              onPress={() => setGridYear((year) => year + 1)}
              disabled={gridYear >= maxYear}
              activeOpacity={0.85}
            >
              <Icon
                name="chevron-right"
                size={20}
                color={styles.navChevron?.color}
              />
            </TouchableOpacity>
          </View>
          <View style={styles.monthGridCells}>
            {Array.from({ length: 12 }, (_, index) => {
              const monthKey = `${gridYear}-${String(index + 1).padStart(2, "0")}`;
              const isOn = monthKey === monthKeyOf(focusedDate);
              const disabled = monthKey > maxMonthKey;
              return (
                <TouchableOpacity
                  key={monthKey}
                  style={[
                    styles.monthGridCell,
                    isOn && styles.monthGridCellOn,
                    disabled && styles.weekNavButtonDisabled,
                  ]}
                  onPress={() => {
                    setMonthGridOpen(false);
                    onPickMonth(monthKey);
                  }}
                  disabled={disabled}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.monthGridCellText,
                      isOn && styles.monthGridCellTextOn,
                    ]}
                  >
                    {capitalize(formatMonthShort(monthKey))}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}

      {viewMode === "week" ? (
        <View style={styles.weekNavRow}>
          {navButton(prevWeek, "chevron-left", "previous week")}
          <View style={styles.weekNavTitleBox}>
            <Text
              style={[styles.weekNavTitle, { fontFamily: semiBoldFontFamily }]}
            >
              {t("schedule.week", { number: weekNumber })}
            </Text>
          </View>
          {navButton(nextWeek, "chevron-right", "next week")}
        </View>
      ) : null}

      {viewMode === "month" ? (
        <View style={styles.weekStrip}>
          {CALENDAR_WEEKDAYS.map((fallback, columnIndex) => (
            <Text key={fallback} style={styles.monthWeekdayHeader}>
              {(Array.isArray(weekdayLabels)
                ? weekdayLabels[columnIndex]
                : null) || fallback}
            </Text>
          ))}
        </View>
      ) : null}
      {viewMode === "custom"
        ? null
        : (viewMode === "month" ? monthWeeks : [weekKeys]).map((keys) => (
            <View
              key={keys[0]}
              style={[
                styles.weekStrip,
                viewMode === "month" && styles.monthStrip,
              ]}
            >
              {keys.map((dateKey, columnIndex) =>
                renderDay(dateKey, columnIndex, viewMode === "month"),
              )}
            </View>
          ))}
    </View>
  );
}

// The day's hours as one bar: normal in blue, övertid in orange — paler
// while the övertid still waits for a manager.
export function HoursBar({
  styles,
  totalMs,
  overtimeMs,
  obMs = 0,
  pending,
  onAccent,
  wide,
}) {
  const overtime = Math.min(overtimeMs || 0, totalMs);
  const ob = Math.min(obMs || 0, Math.max(0, totalMs - overtime));
  const normal = totalMs - overtime - ob;
  return (
    <View
      style={[
        styles.hoursBar,
        wide && styles.hoursBarWide,
        onAccent && styles.hoursBarOnAccent,
      ]}
      testID="shifts-hours-bar"
    >
      {normal > 0 ? (
        <View
          style={[
            styles.hoursBarNormal,
            onAccent && styles.hoursBarNormalOnAccent,
            { flex: normal },
          ]}
        />
      ) : null}
      {overtime > 0 ? (
        <View
          style={[
            styles.hoursBarOvertime,
            pending && styles.hoursBarPending,
            { flex: overtime },
          ]}
        />
      ) : null}
      {ob > 0 ? <View style={[styles.hoursBarOb, { flex: ob }]} /> : null}
    </View>
  );
}

// "Normal 8 h", "Övertid 2 h" and "OB 1 h" with their status, in a shift
// card when the day has övertid or OB; a manager gets Godkänn / Neka while
// any of it waits.
function PayStatusRow({ styles, t, label, ms, pending, valueStyle }) {
  return (
    <View style={styles.overtimeRow}>
      <Text style={styles.overtimeLabel}>{label}</Text>
      <View style={styles.overtimeValueGroup}>
        {pending ? null : (
          <Text style={[styles.overtimeChip, styles.overtimeChipOk]}>
            {t("shifts.overtimeApproved")}
          </Text>
        )}
        <Text style={[styles.overtimeValue, valueStyle]}>
          {formatDurationCompact(ms)}
        </Text>
      </View>
    </View>
  );
}

export function ShiftOvertime({
  shift,
  styles,
  t,
  semiBoldFontFamily,
  canDecide,
  busy,
  onDecide,
}) {
  const overtimeMs = Number(shift.overtimeMs) || 0;
  const obMs = Number(shift.obMs) || 0;
  const totalMs =
    shift.manualDurationMs != null
      ? Number(shift.manualDurationMs)
      : Number(shift.durationMs) || 0;
  // The bar and «Normal» show on every day with hours, not only with övertid.
  if (!totalMs && !overtimeMs && !obMs) return null;
  const overtimePending = overtimeMs > 0 && shift.overtimeStatus !== "approved";
  const obPending = obMs > 0 && shift.obStatus !== "approved";
  const pending = overtimePending || obPending;

  return (
    <View style={styles.overtimeBox}>
      <HoursBar
        styles={styles}
        wide
        totalMs={Math.max(totalMs, overtimeMs + obMs)}
        overtimeMs={overtimeMs}
        obMs={obMs}
        pending={overtimePending}
      />
      <View style={styles.overtimeRow}>
        <Text style={styles.overtimeLabel}>
          {t("dayReport.hourType.normal")}
        </Text>
        <Text style={styles.overtimeValue}>
          {formatDurationCompact(Math.max(0, totalMs - overtimeMs - obMs))}
        </Text>
      </View>
      {overtimeMs ? (
        <PayStatusRow
          styles={styles}
          t={t}
          label={t("dayReport.hourType.overtime")}
          ms={overtimeMs}
          pending={overtimePending}
          valueStyle={styles.overtimeValueOrange}
        />
      ) : null}
      {obMs ? (
        <PayStatusRow
          styles={styles}
          t={t}
          label={t("shifts.ob")}
          ms={obMs}
          pending={obPending}
          valueStyle={styles.dayEntryStepValueOb}
        />
      ) : null}
      {canDecide && pending ? (
        <View style={styles.overtimeActions}>
          <TouchableOpacity
            style={styles.overtimeDeny}
            onPress={() => onDecide(false)}
            disabled={busy}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.overtimeDenyText,
                { fontFamily: semiBoldFontFamily },
              ]}
            >
              {t("shifts.denyOvertime")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.overtimeApprove}
            onPress={() => onDecide(true)}
            disabled={busy}
            activeOpacity={0.85}
            testID="shifts-approve-overtime"
          >
            {busy ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text
                style={[
                  styles.overtimeApproveText,
                  { fontFamily: semiBoldFontFamily },
                ]}
              >
                {t("shifts.approveOvertime")}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

// The chosen period at a glance: all hours, then each payslip line, then the
// hours month by month.
export function PeriodSummary({ summary, styles, t, semiBoldFontFamily }) {
  if (!summary) {
    return (
      <View style={styles.dayEntryCard}>
        <ActivityIndicator />
      </View>
    );
  }
  const { totals, rows } = summary;
  const normalMs = Math.max(0, totals.ms - totals.overtimeMs - totals.obMs);
  const lines = [
    [t("dayReport.hourType.normal"), formatDurationCompact(normalMs), null],
    totals.overtimeMs > 0 && [
      t("dayReport.hourType.overtime"),
      formatDurationCompact(totals.overtimeMs),
      styles.overtimeValueOrange,
    ],
    totals.obMs > 0 && [
      t("shifts.ob"),
      formatDurationCompact(totals.obMs),
      styles.dayEntryStepValueOb,
    ],
    totals.travelH > 0 && [
      t("shifts.travelTime"),
      formatDurationCompact(Math.round(totals.travelH * 3600000)),
      null,
    ],
    totals.km > 0 && [
      `${t("shifts.car")} (km)`,
      String(Math.round(totals.km)),
      null,
    ],
    totals.perDiemHalf + totals.perDiemFull > 0 && [
      t("dayReport.perDiem"),
      // Counted like the day row: two full and a half = 2½.
      `${totals.perDiemFull + Math.floor(totals.perDiemHalf / 2) || ""}${
        totals.perDiemHalf % 2 ? "½" : ""
      }`,
      null,
    ],
  ].filter(Boolean);

  return (
    <View style={styles.dayEntryCard}>
      <View style={styles.dayEntryValueRow}>
        <Text style={styles.dayEntryLabel}>{t("shifts.totalHours")}</Text>
        <Text
          style={[styles.periodTotalValue, { fontFamily: semiBoldFontFamily }]}
        >
          {formatDurationCompact(totals.ms)}
        </Text>
      </View>
      {lines.map(([label, value, valueStyle]) => (
        <View key={label} style={styles.overtimeRow}>
          <Text style={styles.overtimeLabel}>{label}</Text>
          <Text style={[styles.overtimeValue, valueStyle]}>{value}</Text>
        </View>
      ))}
      {rows.length > 1 ? (
        <>
          <Text style={styles.dayEntrySection}>{t("shifts.view.month")}</Text>
          {rows.map((row) => (
            <View key={row.month} style={styles.overtimeRow}>
              <Text style={styles.overtimeLabel}>
                {capitalize(formatMonthLabel(row.month))}
              </Text>
              <Text style={styles.overtimeValue}>
                {formatDurationCompact(row.ms)}
              </Text>
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
}

// One pay line of the day card with − / + (OB, Restid, Bil).
function DayStepRow({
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
function DayInputRow({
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

// Pick-one chips under a label (Traktamente, Frånvaro).
function DayChoiceRow({ styles, label, options, value, onPick, disabled }) {
  return (
    <View style={styles.dayEntryChoice}>
      <Text style={styles.dayEntryLabel}>{label}</Text>
      {/* Pills never wrap: one line that scrolls sideways (owner 04.12). */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayEntryChips}
      >
        {options.map(([key, text]) => {
          const active = key === value;
          return (
            <TouchableOpacity
              key={key}
              style={[styles.dayEntryChip, active && styles.dayEntryChipActive]}
              onPress={() => onPick(key)}
              disabled={disabled}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.dayEntryChipText,
                  active && styles.dayEntryChipTextActive,
                ]}
              >
                {text}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const ABSENCE_TYPES = ["sick", "vab", "vacation", "parental", "leave"];

// Traktamente stepped like the other pay lines: none → half → full.
const PER_DIEM_STEPS = ["none", "half", "full"];
const PER_DIEM_VALUE = { none: "0", half: "½", full: "1" };

// The day's absence: what was reported (and whether the manager agreed), or
// the types to report one with.
function DayAbsenceRow({ styles, t, absence, onReport, saving }) {
  const [open, setOpen] = React.useState(false);
  if (absence) {
    return (
      <View style={styles.dayEntryValueRow}>
        <Text style={styles.dayEntryLabel}>{t("shifts.absence")}</Text>
        <Text style={styles.dayEntryAbsenceValue}>
          {`${t(`schedule.leaveTypes.${absence.type}`)} · ${
            absence.status === "approved"
              ? t("shifts.overtimeApproved")
              : t("shifts.absencePending")
          }`}
        </Text>
      </View>
    );
  }
  // Folded to one line until asked for, so it doesn't compete with the hours.
  if (!open) {
    return (
      <TouchableOpacity
        style={styles.dayEntryValueRow}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
      >
        <Text style={styles.dayEntryLabel}>{t("shifts.absence")}</Text>
        <Text style={styles.dayEntryLink}>{`＋ ${t("dayReport.add")}`}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <DayChoiceRow
      styles={styles}
      label={t("shifts.absence")}
      options={ABSENCE_TYPES.map((type) => [
        type,
        t(`schedule.leaveTypes.${type}`),
      ])}
      value={null}
      onPick={onReport}
      disabled={saving}
    />
  );
}

// «Manuella timmar» row of the day card: the day's hours, or «＋ Lägg till»
// when there are none (valueMs null). Shared by Arbetspass and Körjournal.
export function DayManualHoursRow({ styles, t, valueMs, onPress, testID }) {
  const empty = valueMs == null;
  return (
    <View style={styles.dayEntryValueRow}>
      <Text style={styles.dayEntryLabel}>{t("shifts.manualHours")}</Text>
      <TouchableOpacity onPress={onPress} activeOpacity={0.6} testID={testID}>
        <Text style={empty ? styles.dayEntryLink : styles.dayEntryValue}>
          {empty ? `＋ ${t("dayReport.add")}` : formatDurationCompact(valueMs)}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// «Kommentar» row of the day card: «＋ Lägg till» until tapped or a note
// exists, then the note field. The caller saves (onChangeText / onBlur) and
// shows its header check while typing (onFocus / onBlur).
export function DayNoteRow({
  styles,
  t,
  value,
  onChangeText,
  onFocus,
  onBlur,
  testID,
}) {
  const [open, setOpen] = React.useState(false);
  if (!open && !value) {
    return (
      <TouchableOpacity
        style={styles.dayEntryValueRow}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
      >
        <Text style={styles.dayEntryLabel}>{t("shifts.comment")}</Text>
        <Text style={styles.dayEntryLink}>{`＋ ${t("dayReport.add")}`}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <View style={styles.dayEntryChoice}>
      <Text style={styles.dayEntryLabel}>{t("shifts.comment")}</Text>
      <TextInput
        style={styles.dayEntryNote}
        defaultValue={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onBlur={onBlur}
        multiline
        autoFocus={open && !value}
        testID={testID}
      />
    </View>
  );
}

// Manual hours for the chosen day, typed in a card under the week controls.
// The value lands in the pending map like before and is saved with the header
// check or the Save button here. What goes over the day's plan is proposed as
// övertid; − / + change it.
export function DayHoursEntry({
  styles,
  t,
  semiBoldFontFamily,
  isEditing,
  seed,
  inlineValueRef,
  onStashInput,
  onChangeTotal,
  split,
  onStepOvertime,
  onEdit,
  onSave,
  saving,
  autosaveState,
  pendingHours,
  pendingOvertime,
  hasShifts,
  onLayout,
  extras,
  onChangeExtra,
  absence,
  onReportAbsence,
  savingAbsence,
  hiddenFields = [],
  dayShift,
  onOpenDayReport,
  previousTravel,
  extrasVersion = 0,
  kmFromTrips = false,
}) {
  const hoursInputRef = React.useRef(null);
  // Rows the employer switched off are not offered; saved values stay.
  const shows = (field) => !hiddenFields.includes(field);
  const absenceRow =
    onReportAbsence && shows("absence") ? (
      <DayAbsenceRow
        styles={styles}
        t={t}
        absence={absence}
        onReport={onReportAbsence}
        saving={savingAbsence}
      />
    ) : null;
  const saveButton = (
    <TouchableOpacity
      style={styles.dayEntryPrimary}
      onPress={onSave}
      disabled={saving}
      activeOpacity={0.85}
    >
      {saving ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : (
        <Text
          style={[
            styles.dayEntryPrimaryText,
            { fontFamily: semiBoldFontFamily },
          ]}
        >
          {t("common.save")}
        </Text>
      )}
    </TouchableOpacity>
  );

  if (isEditing) {
    return (
      <View style={styles.dayEntryCard} onLayout={onLayout}>
        {split ? (
          <>
            {split.total > 0 ? (
              <HoursBar
                styles={styles}
                wide
                totalMs={split.total * 3600000}
                overtimeMs={split.overtime * 3600000}
                obMs={split.ob * 3600000}
              />
            ) : null}
            <Text style={styles.dayEntryHint}>
              {t("shifts.dayTotal", {
                total: formatDurationCompact(Math.round(split.total * 3600000)),
                plan: formatDurationCompact(Math.round(split.plan * 3600000)),
              })}
              {autosaveState ? (
                <Text
                  style={
                    autosaveState === "saved" ? styles.dayEntrySaved : null
                  }
                >
                  {"  ·  "}
                  {autosaveState === "saved"
                    ? `${t("shifts.saved")} ✓`
                    : t("shifts.saving")}
                </Text>
              ) : null}
            </Text>
          </>
        ) : null}
        <View style={styles.dayEntryOvertimeRow}>
          <Text style={styles.dayEntryLabel}>{t("shifts.workHours")}</Text>
          {/* Same columns as the − / + rows, so every number sits in one
              line; the hours are typed into the round cell in the middle. */}
          <View style={styles.dayEntryStepper}>
            <TouchableOpacity
              style={styles.dayEntryStep}
              onPress={() => hoursInputRef.current?.focus()}
              activeOpacity={0.7}
              accessibilityLabel={t("shifts.editHours")}
            >
              <Icon name="edit-2" size={16} color={styles.weekNavIcon?.color} />
            </TouchableOpacity>
            <View style={styles.dayEntryHoursCell}>
              <TextInput
                ref={hoursInputRef}
                style={[
                  styles.dayEntryHoursInput,
                  { fontFamily: semiBoldFontFamily },
                ]}
                defaultValue={seed}
                onChangeText={(text) => {
                  const clean = text.replace(/[^0-9.,]/g, "").slice(0, 5);
                  inlineValueRef.current = clean;
                  onChangeTotal?.(clean);
                }}
                keyboardType="decimal-pad"
                autoFocus
                selectTextOnFocus
                returnKeyType="done"
                placeholder="0"
                placeholderTextColor="#9BB0C1"
                onSubmitEditing={onStashInput}
                onBlur={onStashInput}
              />
            </View>
            <TouchableOpacity
              style={[styles.dayEntryStep, styles.dayEntryStepSave]}
              onPress={onSave}
              disabled={saving}
              activeOpacity={0.85}
              accessibilityLabel={t("common.save")}
              testID="shifts-save-hours"
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Icon name="check" size={20} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
        {split && shows("overtime") ? (
          <>
            <View style={styles.dayEntryOvertimeRow}>
              <Text style={styles.dayEntryLabel}>
                {t("dayReport.hourType.overtime")}
              </Text>
              <View style={styles.dayEntryStepper}>
                <TouchableOpacity
                  style={styles.dayEntryStep}
                  onPress={() => onStepOvertime(-0.5)}
                  activeOpacity={0.7}
                  accessibilityLabel="less overtime"
                >
                  <Icon
                    name="minus"
                    size={18}
                    color={styles.weekNavIcon?.color}
                  />
                </TouchableOpacity>
                <Text
                  style={[
                    styles.dayEntryStepValue,
                    { fontFamily: semiBoldFontFamily },
                  ]}
                >
                  {formatDurationShort(Math.round(split.overtime * 3600000))}
                </Text>
                <TouchableOpacity
                  style={styles.dayEntryStep}
                  onPress={() => onStepOvertime(0.5)}
                  activeOpacity={0.7}
                  accessibilityLabel="more overtime"
                >
                  <Icon
                    name="plus"
                    size={18}
                    color={styles.weekNavIcon?.color}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </>
        ) : null}
        {extras && onChangeExtra ? (
          <>
            {shows("ob") ? (
              <DayStepRow
                styles={styles}
                semiBoldFontFamily={semiBoldFontFamily}
                label={t("shifts.ob")}
                value={formatDurationShort(Math.round(extras.ob * 3600000))}
                valueStyle={styles.dayEntryStepValueOb}
                step={0.5}
                onStep={(delta) => onChangeExtra("ob", delta)}
              />
            ) : null}
            {shows("travel") ? (
              <DayInputRow
                key={`travel-${extrasVersion}`}
                styles={styles}
                t={t}
                semiBoldFontFamily={semiBoldFontFamily}
                label={`${t("shifts.travelTime")} (${t("shifts.hoursUnit")})`}
                value={extras.travel}
                decimal
                onChange={(value) => onChangeExtra("travelSet", value)}
                copyValue={
                  previousTravel?.travel > 0 ? previousTravel.travel : null
                }
                onCopy={(value) => onChangeExtra("copyTravel", value)}
              />
            ) : null}
            {shows("mileage") ? (
              <DayInputRow
                key={`km-${extrasVersion}`}
                styles={styles}
                t={t}
                semiBoldFontFamily={semiBoldFontFamily}
                label={`${t("shifts.car")} (km)`}
                value={extras.km}
                decimal
                readOnly={kmFromTrips}
                onChange={(value) => onChangeExtra("kmSet", value)}
                copyValue={previousTravel?.km > 0 ? previousTravel.km : null}
                onCopy={(value) => onChangeExtra("copyKm", value)}
              />
            ) : null}
            {shows("perDiem") ? (
              <DayStepRow
                styles={styles}
                semiBoldFontFamily={semiBoldFontFamily}
                label={t("dayReport.perDiem")}
                value={PER_DIEM_VALUE[extras.perDiem] || "0"}
                valueStyle={styles.dayEntryStepValuePlain}
                step={1}
                onStep={(delta) => {
                  const at = PER_DIEM_STEPS.indexOf(extras.perDiem || "none");
                  const next = PER_DIEM_STEPS[at + delta];
                  if (next) onChangeExtra("perDiem", next);
                }}
              />
            ) : null}
          </>
        ) : null}
        {absenceRow}
        {onOpenDayReport
          ? [
              // Körjournal: the day's trips live in the day report.
              ...(Array.isArray(dayShift?.trips)
                ? [
                    [
                      "trips",
                      t("dayReport.travelLabel"),
                      dayShift.trips.length
                        ? String(dayShift.trips.length)
                        : null,
                    ],
                  ]
                : []),
              [
                "photos",
                t("shifts.photos"),
                Array.isArray(dayShift?.photos) && dayShift.photos.length
                  ? String(dayShift.photos.length)
                  : null,
              ],
              ["expenses", t("shifts.receipts"), null],
            ]
              .filter(([focus]) =>
                shows(
                  focus === "expenses"
                    ? "receipts"
                    : focus === "trips"
                      ? "mileage"
                      : focus,
                ),
              )
              .map(([focus, label, count]) => (
                <TouchableOpacity
                  key={focus}
                  style={styles.dayEntryValueRow}
                  onPress={() => onOpenDayReport(focus)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.dayEntryLabel}>{label}</Text>
                  <Text
                    style={count ? styles.dayEntryCount : styles.dayEntryLink}
                  >
                    {count || `＋ ${t("dayReport.add")}`}
                  </Text>
                </TouchableOpacity>
              ))
          : null}
        {extras && onChangeExtra ? (
          <DayNoteRow
            styles={styles}
            t={t}
            value={extras.note}
            onChangeText={(text) => onChangeExtra("note", text)}
          />
        ) : null}
      </View>
    );
  }

  if (pendingHours != null) {
    const totalMs = Math.round(pendingHours * 3600000);
    const overtimeMs = Math.round((pendingOvertime || 0) * 3600000);
    return (
      <View style={styles.dayEntryCard} onLayout={onLayout}>
        <DayManualHoursRow
          styles={styles}
          t={t}
          valueMs={totalMs}
          onPress={onEdit}
        />
        {overtimeMs > 0 ? (
          <>
            <HoursBar
              styles={styles}
              wide
              totalMs={totalMs}
              overtimeMs={overtimeMs}
              pending
            />
            <Text style={styles.dayEntryHint}>
              {t("shifts.overtimeSplitShort", {
                normal: formatDurationCompact(totalMs - overtimeMs),
                overtime: formatDurationCompact(overtimeMs),
              })}
            </Text>
          </>
        ) : null}
        {saveButton}
      </View>
    );
  }

  if (hasShifts) {
    return (
      <TouchableOpacity
        style={styles.dayEntrySecondary}
        onPress={onEdit}
        onLayout={onLayout}
        activeOpacity={0.85}
      >
        <Icon name="edit-2" size={16} color={styles.weekNavIcon?.color} />
        <Text
          style={[
            styles.dayEntrySecondaryText,
            { fontFamily: semiBoldFontFamily },
          ]}
        >
          {t("shifts.editHours")}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.dayEntryCard} onLayout={onLayout}>
      {absence ? null : (
        <Text style={styles.dayEntryEmpty}>{t("shifts.noShiftsDay")}</Text>
      )}
      <TouchableOpacity
        style={styles.dayEntryPrimary}
        onPress={onEdit}
        activeOpacity={0.85}
        testID="shifts-add-hours"
      >
        <Text
          style={[
            styles.dayEntryPrimaryText,
            { fontFamily: semiBoldFontFamily },
          ]}
        >
          {`＋ ${t("shifts.addHours")}`}
        </Text>
      </TouchableOpacity>
      {absenceRow}
    </View>
  );
}
