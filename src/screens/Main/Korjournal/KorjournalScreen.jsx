import React, { useCallback, useContext, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";

import { Screen } from "../../../components/common/Screen/Screen";
import { Badge } from "../../../components/common/ui";
import { PeriodSheet } from "../../../components/common/PeriodSheet/PeriodSheet";
import AuthContext from "../../../contexts/AuthContext";
import { shiftService } from "../../../services/shift.service";
import { useTheme } from "../../../theme/ThemeContext";
import { formatYmd } from "../../../utils/dateLocale";
import { formatDecimal } from "../../../utils/parseDecimal";
import {
  formatMonthLabel,
  getCurrentMonthKey,
  getTodayDateKey,
} from "../../../utils/shifts";
import {
  getISOWeekNumber,
  monthKeyOf,
  weekDateKeys,
} from "../../../utils/shiftsCalendar";
import {
  SelectionSummary,
  ShiftWeekPicker,
} from "../Shifts/ShiftsScreen.parts";
import { createStyles as createShiftStyles } from "../Shifts/ShiftsScreen.styles";

// Körjournal (owner 04.12): the worker's trips day by day, with the SAME
// calendar and totals card as Arbetspass — km where the hours are. The trip
// itself (km, time, Play) lives on home on a trip order, never twice here.
// Under the calendar: the chosen day's trips; a tap opens that day's report.
const KM = (km) => formatDecimal(Math.round((Number(km) || 0) * 10) / 10);
const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const monthEnd = (monthKey) => {
  const [y, m] = monthKey.split("-").map(Number);
  return `${monthKey}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
};

export default function KorjournalScreen({ navigation }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { user } = useContext(AuthContext);
  const shiftStyles = useMemo(
    () => createShiftStyles(theme.content),
    [theme.content],
  );
  const styles = useMemo(() => createStyles(theme), [theme]);
  const weekdayLabels = t("shifts.weekdays", { returnObjects: true });

  const todayKey = getTodayDateKey();
  const maxMonthKey = getCurrentMonthKey();
  const [viewMode, setViewMode] = useState("week");
  const [focusedDate, setFocusedDate] = useState(todayKey);
  const [custom, setCustom] = useState({ from: null, to: null });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const userId = user?._id || user?.id;

  const selectedMonth = monthKeyOf(focusedDate);
  const weekKeys = weekDateKeys(focusedDate);
  // Loaded span: the month and the whole shown week (it may spill over).
  const range =
    viewMode === "custom" && custom.from && custom.to
      ? custom.from <= custom.to
        ? { from: custom.from, to: custom.to }
        : { from: custom.to, to: custom.from }
      : {
          from: [`${selectedMonth}-01`, weekKeys[0]].sort()[0],
          to: [monthEnd(selectedMonth), weekKeys[6]].sort()[1],
        };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const report = await shiftService.getKorjournal(range);
      setRows(Array.isArray(report?.rows) ? report.rows : []);
    } catch (error) {
      console.error("Failed to load körjournal:", error);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const kmByDay = useMemo(() => {
    const map = new Map();
    rows.forEach((row) => {
      const key = String(row?.date || "").slice(0, 10);
      map.set(key, (map.get(key) || 0) + (Number(row?.km) || 0));
    });
    return map;
  }, [rows]);
  const sumKm = (keys) => keys.reduce((s, k) => s + (kmByDay.get(k) || 0), 0);
  const monthKm = [...kmByDay.entries()]
    .filter(([key]) => monthKeyOf(key) === selectedMonth)
    .reduce((s, [, km]) => s + km, 0);

  const dayRows =
    viewMode === "custom"
      ? rows
      : rows.filter((row) => String(row?.date).slice(0, 10) === focusedDate);

  const openDay = async (date) => {
    try {
      const shifts = await shiftService.list({
        from: date,
        to: date,
        ...(userId ? { workerId: userId } : {}),
      });
      const list = Array.isArray(shifts) ? shifts : shifts?.shifts || [];
      const day = list.find((s) => s.shiftDate === date) || list[0];
      if (day) navigation.navigate("DayReport", { shift: day });
    } catch (error) {
      console.error("Failed to open the day:", error);
    }
  };

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await shiftService.downloadKorjournal(range);
    } catch (error) {
      console.error("Failed to download körjournal:", error);
      Alert.alert(t("common.error"), t("myAccount.korjournalFailed"));
    } finally {
      setDownloading(false);
    }
  };

  const changeViewMode = (mode) => {
    setViewMode(mode);
    if (mode === "custom") setSheetOpen(true);
  };

  const textColor = theme.content.textPrimary;
  const customLabel =
    custom.from && custom.to
      ? `${formatYmd(range.from)} – ${formatYmd(range.to)}`
      : t("schedule.views.custom");

  return (
    <Screen
      title={t("korjournal.title")}
      onBack={() => navigation.goBack()}
      right={
        <TouchableOpacity
          style={styles.headerButton}
          onPress={download}
          disabled={downloading}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={t("korjournal.download")}
          testID="korjournal-download"
        >
          {downloading ? (
            <ActivityIndicator color={textColor} />
          ) : (
            <Icon name="download" size={20} color={textColor} />
          )}
        </TouchableOpacity>
      }
    >
      <ScrollView contentContainerStyle={styles.content}>
        <ShiftWeekPicker
          styles={shiftStyles}
          t={t}
          semiBoldFontFamily={theme.text.fontFamily.semiBold}
          focusedDate={focusedDate}
          todayDateKey={todayKey}
          selectedMonth={selectedMonth}
          maxMonthKey={maxMonthKey}
          weekdayLabels={weekdayLabels}
          dayMap={kmByDay}
          daySourceMs={(km) => km || 0}
          sourceColor={theme.colors.primary}
          hoursSource="km"
          pendingManual={{}}
          selectMode={false}
          selectedDates={[]}
          onDayPress={(key) => {
            if (viewMode === "month") setViewMode("week");
            setFocusedDate(key);
          }}
          onFocusDate={setFocusedDate}
          onPickMonth={(monthKey) =>
            setFocusedDate(
              monthKey === maxMonthKey ? todayKey : `${monthKey}-01`,
            )
          }
          viewMode={viewMode}
          onChangeViewMode={changeViewMode}
          periodLabel={customLabel}
          onPickPeriod={() => setSheetOpen(true)}
          formatValue={KM}
          showBars={false}
        />

        {loading ? (
          <ActivityIndicator style={styles.loader} color={textColor} />
        ) : dayRows.length === 0 ? (
          <Text style={styles.empty}>{t("korjournal.empty")}</Text>
        ) : (
          <View style={styles.card}>
            {dayRows.map((row, index) => (
              <TouchableOpacity
                key={`${row.date}-${index}`}
                style={[
                  styles.row,
                  index === dayRows.length - 1 && styles.rowLast,
                ]}
                onPress={() => openDay(String(row.date).slice(0, 10))}
                activeOpacity={0.7}
                testID={`korjournal-row-${index}`}
              >
                <View style={styles.rowMain}>
                  {viewMode === "custom" ? (
                    <Text style={styles.rowDate}>{formatYmd(row.date)}</Text>
                  ) : null}
                  <Text style={styles.rowRoute} numberOfLines={1}>
                    {`${row.from || "—"} → ${row.to || "—"}`}
                  </Text>
                  {row.purpose ? (
                    <Text style={styles.rowPurpose} numberOfLines={1}>
                      {row.purpose}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.rowSide}>
                  <Text style={styles.rowKm}>{`${KM(row.km)} km`}</Text>
                  <Badge
                    label={
                      row.check === "manual"
                        ? t("korjournal.manual")
                        : t("korjournal.gps")
                    }
                    tone={
                      row.check === "gps-over"
                        ? "warning"
                        : row.check === "gps"
                          ? "success"
                          : "neutral"
                    }
                  />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {viewMode === "custom" ? (
          <SelectionSummary
            heroValueMs={sumKm([...kmByDay.keys()])}
            weekValueMs={rows.length}
            weekLabel={t("korjournal.tripsCount", { count: rows.length })}
            monthLabel={customLabel}
            selectedDates={[]}
            styles={shiftStyles}
            regularFontFamily={theme.text.fontFamily.regular}
            t={t}
            formatValue={(v) => v}
          />
        ) : (
          <SelectionSummary
            heroValueMs={monthKm}
            weekValueMs={sumKm(weekKeys)}
            weekLabel={t("schedule.week", {
              number: getISOWeekNumber(new Date(`${weekKeys[0]}T12:00:00`)),
            })}
            monthLabel={capitalize(formatMonthLabel(selectedMonth))}
            selectedDates={[]}
            styles={shiftStyles}
            regularFontFamily={theme.text.fontFamily.regular}
            t={t}
            formatValue={(km) => `${KM(km)} km`}
          />
        )}
      </ScrollView>

      <PeriodSheet
        visible={sheetOpen}
        from={custom.from}
        to={custom.to}
        onChange={setCustom}
        onApply={() => setSheetOpen(false)}
        onClose={() => setSheetOpen(false)}
      />
    </Screen>
  );
}

const createStyles = (theme) => {
  const c = theme.content;
  return StyleSheet.create({
    content: { paddingBottom: 140, gap: 12 },
    headerButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
    },
    loader: { marginTop: 24 },
    empty: {
      color: c.textMuted,
      fontSize: 15,
      textAlign: "center",
      marginVertical: 16,
    },
    card: { backgroundColor: c.surface, borderRadius: 16, overflow: "hidden" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowMain: { flex: 1, gap: 2 },
    rowDate: { color: c.textMuted, fontSize: 13 },
    rowRoute: { color: c.textPrimary, fontSize: 16, fontWeight: "500" },
    rowPurpose: { color: c.textSecondary || c.textMuted, fontSize: 14 },
    rowSide: { alignItems: "flex-end", gap: 4 },
    rowKm: {
      color: c.textPrimary,
      fontSize: 16,
      fontWeight: "600",
      fontVariant: ["tabular-nums"],
    },
  });
};
