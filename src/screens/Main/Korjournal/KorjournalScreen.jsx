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
import { PeriodTabs } from "../../../components/common/PeriodTabs/PeriodTabs";
import { PeriodSheet } from "../../../components/common/PeriodSheet/PeriodSheet";
import { MainActionButtons } from "../../../components/common/mainActionButtons/mainActionButtons";
import {
  TripGpsHomeKm,
  useHomeTrip,
} from "../../../components/common/TripGpsHomePanel/TripGpsHomePanel";
import AuthContext from "../../../contexts/AuthContext";
import { useFeedback } from "../../../contexts/FeedbackContext";
import { shiftService } from "../../../services/shift.service";
import { useTheme } from "../../../theme/ThemeContext";
import { formatYmd } from "../../../utils/dateLocale";
import { formatDecimal } from "../../../utils/parseDecimal";
import { korjournalPeriod } from "./korjournalPeriod";

// Körjournal — its own section (owner 04.12: «not an order type, a feature of
// its own»). On top the trip itself: km, the time small under it and one round
// Play / Pause (the same look the owner approved on 03.12). Under it the
// worker's trips for the period (Vecka · Månad · Anpassad), the total and the
// PDF for Skatteverket / the employer. A trip is filed under its day, so a tap
// opens that day's Dagens rapport, where Från / Till / Ärende are filled in.
export default function KorjournalScreen({ navigation }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { user } = useContext(AuthContext);
  const { showSuccess } = useFeedback();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [view, setView] = useState("month");
  const [custom, setCustom] = useState({ from: null, to: null });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [shift, setShift] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const period = korjournalPeriod(view, custom);
  const userId = user?._id || user?.id;

  const load = useCallback(async () => {
    if (!period.from || !period.to) return;
    setLoading(true);
    try {
      setReport(await shiftService.getKorjournal(period));
    } catch (error) {
      console.error("Failed to load körjournal:", error);
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [period.from, period.to]); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      load();
      shiftService
        .getCurrent()
        .then((current) => setShift(current || null))
        .catch(() => setShift(null));
    }, [load]),
  );

  // Ended during the day's shift: straight to Dagens rapport (Från / Till /
  // Ärende); before the shift it waits there for the day.
  const trip = useHomeTrip(shift, {
    onEnded: (entry) => {
      load();
      const own =
        shift?.id &&
        (entry.shiftId === shift.id ||
          (!entry.shiftId && entry.shiftDate === shift.shiftDate));
      if (own && Array.isArray(shift.trips)) {
        navigation.navigate("DayReport", { shift });
        return;
      }
      showSuccess({
        title: t("tripGps.homeSaved", {
          km: formatDecimal(entry?.trip?.gpsKm || 0),
        }),
      });
    },
  });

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
      await shiftService.downloadKorjournal(period);
    } catch (error) {
      console.error("Failed to download körjournal:", error);
      Alert.alert(t("common.error"), t("myAccount.korjournalFailed"));
    } finally {
      setDownloading(false);
    }
  };

  const changeView = (next) => {
    setView(next);
    if (next === "custom") setSheetOpen(true);
  };

  const rows = report?.rows || [];
  const textColor = theme.content.textPrimary;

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
        {trip.available ? (
          <View style={styles.tripBlock}>
            <TripGpsHomeKm running={trip.running} textColor={textColor} />
            <MainActionButtons
              tripMode
              tripRunning={Boolean(trip.running)}
              onTripPress={trip.toggle}
              loading={trip.busy}
              actionButtonColor={theme.colors.primary}
              actionIconColor="#FFFFFF"
            />
          </View>
        ) : null}

        <PeriodTabs
          value={view}
          onChange={changeView}
          testIDPrefix="korjournal-period"
        />
        <Text style={styles.periodText}>
          {`${formatYmd(period.from)} – ${formatYmd(period.to)}`}
        </Text>

        <View style={styles.totals}>
          <Text style={styles.totalKm} testID="korjournal-total">
            {`${formatDecimal(report?.totalKm || 0)} km`}
          </Text>
          <Text style={styles.totalSub}>
            {t("korjournal.tripsCount", { count: rows.length })}
            {report?.gpsKm
              ? ` · ${t("korjournal.gpsKm", { km: formatDecimal(report.gpsKm) })}`
              : ""}
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator style={styles.loader} color={textColor} />
        ) : rows.length === 0 ? (
          <Text style={styles.empty}>{t("korjournal.empty")}</Text>
        ) : (
          <View style={styles.card}>
            {rows.map((row, index) => (
              <TouchableOpacity
                key={`${row.date}-${index}`}
                style={[
                  styles.row,
                  index === rows.length - 1 && styles.rowLast,
                ]}
                onPress={() => openDay(row.date)}
                activeOpacity={0.7}
                testID={`korjournal-row-${index}`}
              >
                <View style={styles.rowMain}>
                  <Text style={styles.rowDate}>{formatYmd(row.date)}</Text>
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
                  <Text style={styles.rowKm}>
                    {`${formatDecimal(row.km)} km`}
                  </Text>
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
      </ScrollView>

      {trip.introSheet}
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
    tripBlock: { alignItems: "center", gap: 20, paddingVertical: 12 },
    periodText: { color: c.textMuted, fontSize: 14, textAlign: "center" },
    totals: { alignItems: "center", gap: 2 },
    totalKm: {
      color: c.textPrimary,
      fontSize: 28,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    totalSub: { color: c.textMuted, fontSize: 14 },
    loader: { marginTop: 24 },
    empty: {
      color: c.textMuted,
      fontSize: 15,
      textAlign: "center",
      marginTop: 24,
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
