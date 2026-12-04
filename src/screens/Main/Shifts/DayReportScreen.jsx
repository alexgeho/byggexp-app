import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { radius, size } from "../../../theme/tokens";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import Icon from "react-native-vector-icons/Feather";

import { useTheme } from "../../../theme/ThemeContext";
import { useFeedback } from "../../../contexts/FeedbackContext";
import {
  expenseService,
  projectService,
  shiftService,
} from "../../../services";
import useHiddenReportFields from "../../../hooks/useHiddenReportFields";
import {
  MAX_DAY_KM,
  MAX_TRIPS,
  editTrip,
  gpsKmDiffers,
  isGpsTrip,
  newGpsTrip,
  newTrip,
  sumTripsKm,
  tripsForSave,
  tripsToForm,
} from "../../../utils/trips";
import { formatDecimal, parseDecimal } from "../../../utils/parseDecimal";
import { pickUploadAssets } from "../../../utils/uploadPicker";
import {
  TRIP_GPS_SHIFT_STREAM_BUSY,
  clearFinishedTrips,
  finishedTripsForShift,
  getRunningTrip,
  hasSeenTripIntro,
  markTripIntroSeen,
  readRunningTrip,
  requestTripPermission,
  runningTripKm,
  startTripGps,
  stopTripGps,
} from "../../../utils/tripGps";
import { TripGpsIntroSheet } from "../../../components/common/TripGpsIntroSheet/TripGpsIntroSheet";
import { FilterSelector } from "../../../components/common/FilterSelector/FilterSelector";
import { BackButton } from "../../../components/common/BackButton/BackButton";
import {
  standardScreenContainer,
  standardScreenHeader,
} from "../../../styles/screenLayout";

// "Dagens rapport" — everything the worker adds to a finished day in one pass.
//
// The layout follows a few of the laws deliberately:
// · Hick's — every choice is a short row of pills, never a dropdown to open.
// · Miller's — three chunks (Tid, Resa, Anteckning), not a wall of fields.
// · Fitts's — 48pt targets and the save button pinned in the thumb zone.
// · Jakob's — the same cards and inset separators the rest of the app uses, so
//   there is nothing new to learn.
// · Postel's — "7,5" and "7.5" are both accepted; blank means zero.
// Each option carries its own colour, used at low opacity when chosen: a
// tinted pill reads as "this one is picked" without shouting over the single
// solid action on the screen (Von Restorff — the thing that must stand out is
// Spara, and only Spara).
const HOUR_TYPES = ["normal", "overtime", "ob"];
const PER_DIEM = ["none", "half", "full"];

const OPTION_COLORS = {
  normal: "#0785F4",
  overtime: "#F3B530",
  ob: "#5222FF",
  none: "#7A94A8",
  half: "#00A8A8",
  full: "#2FA84F",
};

// The same hue at 18% for the fill, so the label stays legible on it.
const tint = (hex) => `${hex}2E`;

// Accepts a comma or a dot, ignores anything else a keyboard might slip in;
// blank is zero.
const toNumber = (value) => parseDecimal(value) ?? 0;

// How often the running trip's km are re-read while the screen is open.
const LIVE_KM_POLL_MS = 3000;

// The server's own words for a rejected report (400), else null.
const serverMessage = (error) => {
  if (error?.response?.status !== 400) return null;
  const message = error.response.data?.message;
  if (Array.isArray(message)) return message.join("\n");
  return message ? String(message) : null;
};

export default function DayReportScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { showSuccess } = useFeedback();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);

  const shift = route.params?.shift || {};
  const shiftId = shift._id || shift.id || route.params?.shiftId;

  const [hourType, setHourType] = useState(shift.hourType || "normal");
  const [travelKm, setTravelKm] = useState(
    shift.travelKm ? String(shift.travelKm) : "",
  );
  // Körjournal — the day's trips. With at least one trip the km field is
  // their sum (read-only); with none it stays a plain manual input.
  // Shown only when the backend knows about trips: it always returns the
  // array (empty or not); an older backend has no such key at all.
  const tripsSupported = Array.isArray(shift.trips);
  const [trips, setTrips] = useState(() => tripsToForm(shift.trips));
  // `trips` is sent only once the list was actually changed here.
  const [tripsDirty, setTripsDirty] = useState(false);
  // Odometer inputs per trip stay folded away unless already filled in.
  const [odometerOpen, setOdometerOpen] = useState(() =>
    tripsToForm(shift.trips).map(
      (trip) => trip.odometerStart !== "" || trip.odometerEnd !== "",
    ),
  );
  const [projectAddress, setProjectAddress] = useState("");
  // Ärende of a new trip. The shift list sends `projectName`, a shift from
  // the server `projectNameSnapshot`; the project itself is the fallback.
  const [projectName, setProjectName] = useState(
    () => shift.projectNameSnapshot || shift.projectName || "",
  );
  const hiddenReportFields = useHiddenReportFields();
  const showMileage = !hiddenReportFields.includes("mileage");
  const showTrips = showMileage && tripsSupported;
  // «Starta resa (GPS)» — only when the backend stores GPS trips.
  const showGpsTrips = showTrips && shift.tripsGps === true;
  // The running GPS trip ({startedAt, totalMeters, …}) or null.
  const [runningTrip, setRunningTrip] = useState(null);
  const [tripGpsBusy, setTripGpsBusy] = useState(false);
  const [tripIntroVisible, setTripIntroVisible] = useState(false);
  // Ended GPS trips of this shift put on the form (cleared once saved), and
  // how many more wait in storage because the day already has 20 trips.
  const finishedIdsRef = useRef(new Set());
  const [finishedWaiting, setFinishedWaiting] = useState(0);
  const [travelHours, setTravelHours] = useState(
    shift.travelMinutes ? String(shift.travelMinutes / 60) : "",
  );
  const [perDiem, setPerDiem] = useState(shift.perDiem || "none");
  const [dayNote, setDayNote] = useState(shift.dayNote || "");
  const [saving, setSaving] = useState(false);
  // The previous reported day, offered as a one-tap prefill.
  const [lastReport, setLastReport] = useState(null);
  const [ataOptions, setAtaOptions] = useState([]);
  const [ataId, setAtaId] = useState(shift.ataId || "");
  const [photoCount, setPhotoCount] = useState(
    Array.isArray(shift.photos) ? shift.photos.length : 0,
  );
  // Utlägg — what the day cost the worker out of pocket. A photographed
  // receipt is scanned for its amount; the amount stays editable, because a
  // crumpled receipt is exactly where a scan gets it wrong (Postel's).
  const [receipt, setReceipt] = useState(null);
  const [expenseAmount, setExpenseAmount] = useState("");
  // Currency read from the scanned receipt (SEK unless it says otherwise).
  const [expenseCurrency, setExpenseCurrency] = useState("SEK");
  const [expenseSupplier, setExpenseSupplier] = useState("");
  const [expenseTotal, setExpenseTotal] = useState(0);
  const [savingExpense, setSavingExpense] = useState(false);
  // A second tap must not fire a second save before the button re-renders.
  const submittingRef = useRef(false);

  // Zeigarnik: an unfinished report nags, so make finishing it one tap when the
  // day looks like the last one — same site, same travel, same bucket.
  useEffect(() => {
    let active = true;
    shiftService
      .getLastDayReport()
      .then((report) => {
        if (active) setLastReport(report || null);
      })
      .catch(() => {
        /* the prefill is a convenience, never a blocker */
      });
    return () => {
      active = false;
    };
  }, []);

  // Which ÄTA this day belongs to, if any. Management data stays out of it —
  // the endpoint returns number and title only.
  useEffect(() => {
    if (!shiftId) return undefined;
    let active = true;
    shiftService
      .getAtaOptions(shiftId)
      .then((rows) => {
        if (active) setAtaOptions(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        /* no ÄTA on this project, or no access — the row simply stays hidden */
      });
    return () => {
      active = false;
    };
  }, [shiftId]);

  const projectId = shift.projectId;
  const shiftDate = shift.shiftDate;

  // The project's address prefills «Till» on a new trip.
  useEffect(() => {
    if (!projectId || !showTrips) return undefined;
    let active = true;
    Promise.resolve(projectService.getById(projectId))
      .then((project) => {
        if (!active) return;
        setProjectAddress(String(project?.location || ""));
        if (project?.name) {
          setProjectName((current) => current || String(project.name));
        }
      })
      .catch(() => {
        /* the prefill is a convenience — the field can simply be typed */
      });
    return () => {
      active = false;
    };
  }, [projectId, showTrips]);

  const projectNameRef = useRef(projectName);
  projectNameRef.current = projectName;

  // The latest list, for adding ended GPS trips without exceeding 20.
  const tripsRef = useRef(trips);
  tripsRef.current = trips;

  // Ended GPS trips of this shift → rows on the form. What doesn't fit stays
  // stored (never lost) and is counted for the message under the list.
  const addFinishedTrips = useCallback((entries) => {
    const fresh = entries.filter(
      (entry) => !finishedIdsRef.current.has(entry.id),
    );
    const room = Math.max(0, MAX_TRIPS - tripsRef.current.length);
    const fitting = fresh.slice(0, room);
    setFinishedWaiting(fresh.length - fitting.length);
    if (!fitting.length) return;
    fitting.forEach((entry) => finishedIdsRef.current.add(entry.id));
    // Ärende = the project, as for a trip added by hand.
    const rows = fitting.map((entry) =>
      newGpsTrip({ ...entry.trip, purpose: projectNameRef.current }),
    );
    tripsRef.current = [...tripsRef.current, ...rows];
    setTrips((previous) => [...previous, ...rows]);
    setTripsDirty(true);
    setOdometerOpen((previous) => [...previous, ...rows.map(() => false)]);
  }, []);

  // A GPS trip keeps running when the app is closed: pick it up again (on any
  // report — it can always be ended), and ended trips of this shift that were
  // never saved come back to the list.
  useEffect(() => {
    let active = true;
    getRunningTrip()
      .then((state) => {
        if (active) setRunningTrip(state);
      })
      .catch(() => {})
      .then(() => (showTrips ? finishedTripsForShift(shiftId, shiftDate) : []))
      .then((entries) => {
        if (active && entries?.length) addFinishedTrips(entries);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showTrips, shiftId, shiftDate, addFinishedTrips]);

  // Live km while the trip runs.
  const tripRunning = Boolean(runningTrip);
  useEffect(() => {
    if (!tripRunning) return undefined;
    const timer = setInterval(() => {
      readRunningTrip()
        .then((state) => setRunningTrip(state))
        .catch(() => {});
    }, LIVE_KM_POLL_MS);
    return () => clearInterval(timer);
  }, [tripRunning]);

  const beginGpsTrip = async () => {
    if (tripGpsBusy) return;
    setTripGpsBusy(true);
    try {
      const permission = await requestTripPermission();
      if (permission === "denied") {
        Alert.alert(t("tripGps.deniedTitle"), t("tripGps.deniedBody"));
        return;
      }
      if (permission === "imprecise") {
        Alert.alert(t("tripGps.preciseTitle"), t("tripGps.preciseBody"));
        return;
      }
      setRunningTrip(await startTripGps({ shiftId, shiftDate }));
    } catch (error) {
      if (error?.code === TRIP_GPS_SHIFT_STREAM_BUSY) {
        Alert.alert(t("tripGps.startFailed"), t("tripGps.shiftStreamBusy"));
        return;
      }
      console.error("Failed to start GPS trip:", error);
      Alert.alert(t("common.error"), t("tripGps.startFailed"));
    } finally {
      setTripGpsBusy(false);
    }
  };

  const startGpsTrip = async () => {
    if (tripGpsBusy) return;
    if (!(await hasSeenTripIntro())) {
      setTripIntroVisible(true);
      return;
    }
    await beginGpsTrip();
  };

  const continueTripIntro = async () => {
    setTripIntroVisible(false);
    await markTripIntroSeen();
    await beginGpsTrip();
  };

  const endGpsTrip = async () => {
    if (tripGpsBusy) return;
    setTripGpsBusy(true);
    try {
      // Filed under the shift the trip started on, whatever report this is.
      const finished = await stopTripGps();
      setRunningTrip(null);
      if (!finished) return;
      if (finished.simulated)
        Alert.alert(t("tripGps.simulatedTitle"), t("tripGps.simulatedBody"));
      if (finished.shiftId && finished.shiftId !== shiftId) {
        Alert.alert(
          t("tripGps.savedForOther", { date: finished.shiftDate || "" }),
        );
        return;
      }
      if (showTrips) addFinishedTrips([finished]);
    } catch (error) {
      console.error("Failed to end GPS trip:", error);
    } finally {
      setTripGpsBusy(false);
    }
  };

  const tripsKm = sumTripsKm(trips);

  const addTrip = () => {
    if (trips.length >= MAX_TRIPS) return;
    setTrips((previous) => [
      ...previous,
      newTrip({
        address: projectAddress,
        projectName,
        // The first trip takes over km already typed for the day.
        km: previous.length ? 0 : toNumber(travelKm),
      }),
    ]);
    setTripsDirty(true);
    setOdometerOpen((previous) => [...previous, false]);
  };

  const removeTrip = (index) => {
    setTrips((previous) => previous.filter((_, at) => at !== index));
    setTripsDirty(true);
    setOdometerOpen((previous) => previous.filter((_, at) => at !== index));
  };

  const changeTrip = (index, field, value) => {
    setTrips((previous) =>
      previous.map((trip, at) =>
        at === index ? editTrip(trip, field, value) : trip,
      ),
    );
    setTripsDirty(true);
  };

  const openOdometer = (index) =>
    setOdometerOpen((previous) =>
      previous.map((open, at) => (at === index ? true : open)),
    );

  // Today's out-of-pocket total for this site, so the number is visible the
  // moment the day is reported rather than at the end of the month.
  const loadExpenseTotal = useCallback(async () => {
    if (!projectId || !shiftDate) return;
    try {
      const rows = await expenseService.list({ projectId });
      const total = (Array.isArray(rows) ? rows : [])
        .filter((row) => String(row.date || "").slice(0, 10) === shiftDate)
        .reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
      setExpenseTotal(total);
    } catch {
      /* the total is informational — never block the report on it */
    }
  }, [projectId, shiftDate]);

  useEffect(() => {
    void loadExpenseTotal();
  }, [loadExpenseTotal]);

  const pickReceipt = useCallback(async () => {
    try {
      const assets = await pickUploadAssets({
        allowsMultipleSelection: false,
        fileNamePrefix: "kvitto",
        documentTypes: ["image/*"],
      });
      if (!assets.length) return;
      const file = assets[0];
      setReceipt(file);

      // Best-effort scan: it fills the amount in, it never decides it.
      try {
        const scanned = await expenseService.scan(file);
        const amount =
          (Number(scanned?.amountExclVat) || 0) + (Number(scanned?.vat) || 0);
        if (amount > 0) setExpenseAmount(String(amount));
        if (scanned?.supplierName) setExpenseSupplier(scanned.supplierName);
        if (/^[A-Z]{3}$/.test(String(scanned?.currency || "")))
          setExpenseCurrency(scanned.currency);
      } catch {
        /* scanning is optional — the amount can simply be typed */
      }
    } catch (error) {
      console.error("Failed to pick receipt:", error);
      Alert.alert(t("common.error"), t("dayReport.photoFailed"));
    }
  }, [t]);

  const saveExpense = useCallback(async () => {
    const amount = toNumber(expenseAmount);
    if (!receipt || amount <= 0 || savingExpense) return;
    setSavingExpense(true);
    try {
      const created = await expenseService.create({
        projectId: projectId || null,
        date: shiftDate,
        amount,
        currency: expenseCurrency,
        supplierName: expenseSupplier.trim(),
      });
      const id = created?._id || created?.id;
      if (id) await expenseService.uploadReceipt(id, receipt);
      setReceipt(null);
      setExpenseAmount("");
      setExpenseSupplier("");
      setExpenseCurrency("SEK");
      await loadExpenseTotal();
    } catch (error) {
      console.error("Failed to save expense:", error);
      Alert.alert(t("common.error"), t("dayReport.expenseFailed"));
    } finally {
      setSavingExpense(false);
    }
  }, [
    expenseAmount,
    expenseSupplier,
    receipt,
    savingExpense,
    projectId,
    shiftDate,
    loadExpenseTotal,
    t,
  ]);

  const addPhoto = useCallback(async () => {
    try {
      const assets = await pickUploadAssets({
        fileNamePrefix: "shift-photo",
        documentTypes: ["image/*"],
      });
      if (!assets.length) return;
      await shiftService.uploadPhotos(shiftId, assets);
      setPhotoCount((previous) => previous + assets.length);
    } catch (error) {
      console.error("Failed to add shift photo:", error);
      Alert.alert(t("common.error"), t("dayReport.photoFailed"));
    }
  }, [shiftId, t]);

  const copyLast = useCallback(() => {
    if (!lastReport) return;
    setHourType(lastReport.hourType || "normal");
    setTravelHours(
      lastReport.travelMinutes ? String(lastReport.travelMinutes / 60) : "",
    );
    setPerDiem(lastReport.perDiem || "none");
    // Km the employer switched off stay as they are.
    if (!showMileage) return;
    setTravelKm(lastReport.travelKm ? formatDecimal(lastReport.travelKm) : "");
    if (!tripsSupported) return;
    // Yesterday's trips again — without the odometer, which is never the
    // same two days running.
    // A copied GPS trip is not a measurement: it becomes a manual trip.
    const lastTrips = tripsToForm(lastReport.trips, {
      withOdometer: false,
      asCopy: true,
    });
    setTrips(lastTrips);
    setTripsDirty(true);
    setOdometerOpen(lastTrips.map(() => false));
  }, [lastReport, showMileage, tripsSupported]);

  const save = async () => {
    if (!shiftId || submittingRef.current) return;
    const savedTrips = showTrips ? tripsForSave(trips) : [];
    // Always the sum too, so a backend without `trips` keeps the km right.
    const dayKm = savedTrips.length
      ? sumTripsKm(savedTrips)
      : toNumber(travelKm);
    if (dayKm > MAX_DAY_KM) {
      Alert.alert(t("common.error"), t("dayReport.tooManyKm"));
      return;
    }
    submittingRef.current = true;
    setSaving(true);
    try {
      await shiftService.saveDayReport(shiftId, {
        hourType,
        ataId: ataId || null,
        travelKm: dayKm,
        ...(showTrips && tripsDirty ? { trips: savedTrips } : {}),
        travelMinutes: Math.round(toNumber(travelHours) * 60),
        perDiem,
        dayNote: dayNote.trim(),
      });
      // Ended GPS trips that were on this form are saved now (or were removed
      // on purpose); ones that didn't fit stay stored.
      if (showTrips && tripsDirty)
        await clearFinishedTrips([...finishedIdsRef.current]);
      showSuccess({ title: t("dayReport.saved") });
      navigation.goBack();
    } catch (error) {
      console.error("Failed to save day report:", error);
      Alert.alert(
        t("common.error"),
        serverMessage(error) || t("dayReport.saveFailed"),
      );
    } finally {
      setSaving(false);
      submittingRef.current = false;
    }
  };

  const Pills = ({ values, value, onChange, labelFor }) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.pills}
    >
      {values.map((option) => {
        const active = option === value;
        const color = OPTION_COLORS[option] || "#0785F4";
        return (
          <TouchableOpacity
            key={option}
            style={[styles.pill, active && { backgroundColor: tint(color) }]}
            onPress={() => onChange(option)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[styles.pillText, active && { color, fontWeight: "700" }]}
            >
              {labelFor(option)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.pageContainer}>
        <View style={styles.header}>
          <BackButton
            onPress={() => navigation.goBack()}
            iconSource={require("../../../assets/Arrow-left.png")}
          />
          <Text style={styles.headerTitle}>{t("dayReport.title")}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {shift.projectNameSnapshot ? (
              <Text style={styles.subtitle}>{shift.projectNameSnapshot}</Text>
            ) : null}

            {lastReport && !shift.reportedAt ? (
              <TouchableOpacity
                style={styles.copyLast}
                onPress={copyLast}
                activeOpacity={0.85}
              >
                <Text style={styles.copyLastText}>
                  {t("dayReport.copyLast", { date: lastReport.shiftDate })}
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* 1 — which bucket the hours belong to */}
            <Text style={styles.sectionLabel}>{t("dayReport.hoursLabel")}</Text>
            <View style={styles.card}>
              <Pills
                values={HOUR_TYPES}
                value={hourType}
                onChange={setHourType}
                labelFor={(option) => t(`dayReport.hourType.${option}`)}
              />
            </View>

            {/* ÄTA — only when the project has any, so the screen stays short
                for the common case of plain contract work. */}
            {ataOptions.length ? (
              <>
                <Text style={styles.sectionLabel}>{t("dayReport.ata")}</Text>
                <View style={styles.card}>
                  <View style={styles.ataRow}>
                    <FilterSelector
                      value={ataId}
                      onChange={setAtaId}
                      placeholder={t("dayReport.noAta")}
                      options={[
                        { value: "", label: t("dayReport.noAta") },
                        ...ataOptions.map((option) => ({
                          value: option.id,
                          label: `ÄTA ${option.number} · ${option.title}`,
                        })),
                      ]}
                    />
                  </View>
                </View>
              </>
            ) : null}

            {/* 2 — travel */}
            <Text style={styles.sectionLabel}>
              {t("dayReport.travelLabel")}
            </Text>
            <View style={styles.card}>
              {/* A running GPS trip can always be ended — even with mileage
                  hidden or on another shift's report. */}
              {runningTrip ? (
                <>
                  <View style={styles.fieldRow}>
                    <Text
                      testID="trip-gps-live"
                      style={[styles.fieldLabel, styles.runningLabel]}
                      numberOfLines={1}
                    >
                      {runningTrip.shiftId && runningTrip.shiftId !== shiftId
                        ? t("tripGps.runningOther", {
                            date: runningTrip.shiftDate || "",
                            km: formatDecimal(runningTripKm(runningTrip)),
                          })
                        : t("tripGps.running", {
                            km: formatDecimal(runningTripKm(runningTrip)),
                          })}
                    </Text>
                    <TouchableOpacity
                      testID="trip-gps-end"
                      style={styles.endTrip}
                      onPress={endGpsTrip}
                      disabled={tripGpsBusy}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                    >
                      {tripGpsBusy ? (
                        <ActivityIndicator color="#0785F4" size="small" />
                      ) : (
                        <Text style={styles.endTripText}>
                          {t("tripGps.end")}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <View style={styles.rowSep} />
                </>
              ) : null}

              {showMileage ? (
                <>
                  <View style={styles.fieldRow}>
                    <Text style={styles.fieldLabel}>{t("dayReport.km")}</Text>
                    {showTrips && trips.length ? (
                      <Text testID="day-report-km-sum" style={styles.kmSum}>
                        {formatDecimal(tripsKm)}
                      </Text>
                    ) : (
                      <TextInput
                        style={styles.fieldInput}
                        value={travelKm}
                        onChangeText={setTravelKm}
                        placeholder="0"
                        placeholderTextColor={theme.content.placeholder}
                        keyboardType="decimal-pad"
                      />
                    )}
                  </View>

                  {/* Körjournal — one block per trip, every input one line. */}
                  {(showTrips ? trips : []).map((trip, index) => (
                    <View key={trip.key}>
                      <View style={styles.rowSep} />
                      <View style={styles.trip}>
                        {isGpsTrip(trip) ? (
                          <View style={styles.tripMeta}>
                            <View style={styles.gpsTag}>
                              <Text style={styles.gpsTagText}>
                                {t("tripGps.tag")}
                              </Text>
                            </View>
                            {gpsKmDiffers(trip) ? (
                              <Text
                                testID="trip-gps-hint"
                                style={styles.gpsHint}
                              >
                                {t("tripGps.measured", {
                                  km: formatDecimal(trip.gpsKm),
                                })}
                              </Text>
                            ) : null}
                          </View>
                        ) : null}
                        <View style={styles.tripRow}>
                          <TextInput
                            style={styles.tripInput}
                            value={trip.from}
                            maxLength={200}
                            onChangeText={(value) =>
                              changeTrip(index, "from", value)
                            }
                            placeholder={t("dayReport.tripFrom")}
                            placeholderTextColor={theme.content.placeholder}
                            accessibilityLabel={t("dayReport.tripFrom")}
                          />
                          <TextInput
                            style={styles.tripInput}
                            value={trip.to}
                            maxLength={200}
                            onChangeText={(value) =>
                              changeTrip(index, "to", value)
                            }
                            placeholder={t("dayReport.tripTo")}
                            placeholderTextColor={theme.content.placeholder}
                            accessibilityLabel={t("dayReport.tripTo")}
                          />
                        </View>
                        <View style={styles.tripRow}>
                          <TextInput
                            style={styles.tripInput}
                            value={trip.purpose}
                            maxLength={200}
                            onChangeText={(value) =>
                              changeTrip(index, "purpose", value)
                            }
                            placeholder={t("dayReport.tripPurpose")}
                            placeholderTextColor={theme.content.placeholder}
                            accessibilityLabel={t("dayReport.tripPurpose")}
                          />
                          <TextInput
                            style={[styles.tripInput, styles.tripKm]}
                            value={trip.km}
                            onChangeText={(value) =>
                              changeTrip(index, "km", value)
                            }
                            placeholder={t("dayReport.tripKm")}
                            placeholderTextColor={theme.content.placeholder}
                            accessibilityLabel={t("dayReport.tripKm")}
                            keyboardType="decimal-pad"
                            selectTextOnFocus
                          />
                          <TouchableOpacity
                            style={styles.tripRemove}
                            onPress={() => removeTrip(index)}
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={t("dayReport.removeTrip")}
                          >
                            <Icon
                              name="trash-2"
                              size={18}
                              color={theme.content.textMuted}
                            />
                          </TouchableOpacity>
                        </View>
                        {odometerOpen[index] ? (
                          <View style={styles.tripRow}>
                            <TextInput
                              style={styles.tripInput}
                              value={trip.odometerStart}
                              onChangeText={(value) =>
                                changeTrip(index, "odometerStart", value)
                              }
                              placeholder={t("dayReport.odometerStart")}
                              placeholderTextColor={theme.content.placeholder}
                              accessibilityLabel={t("dayReport.odometerStart")}
                              keyboardType="number-pad"
                              selectTextOnFocus
                            />
                            <TextInput
                              style={styles.tripInput}
                              value={trip.odometerEnd}
                              onChangeText={(value) =>
                                changeTrip(index, "odometerEnd", value)
                              }
                              placeholder={t("dayReport.odometerEnd")}
                              placeholderTextColor={theme.content.placeholder}
                              accessibilityLabel={t("dayReport.odometerEnd")}
                              keyboardType="number-pad"
                              selectTextOnFocus
                            />
                          </View>
                        ) : (
                          <TouchableOpacity
                            style={styles.odometerToggle}
                            onPress={() => openOdometer(index)}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.odometerToggleText}>
                              {`＋ ${t("dayReport.odometer")}`}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  ))}

                  {/* GPS trip — the button to start one. */}
                  {showGpsTrips && !runningTrip && trips.length < MAX_TRIPS ? (
                    <>
                      <View style={styles.rowSep} />
                      <TouchableOpacity
                        testID="trip-gps-start"
                        style={styles.fieldRow}
                        onPress={startGpsTrip}
                        disabled={tripGpsBusy}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.addTripText}>
                          {`＋ ${t("tripGps.start")}`}
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : null}

                  {showTrips && trips.length < MAX_TRIPS ? (
                    <>
                      <View style={styles.rowSep} />
                      <TouchableOpacity
                        testID="day-report-add-trip"
                        style={styles.fieldRow}
                        onPress={addTrip}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.addTripText}>
                          {`＋ ${t("dayReport.addTrip")}`}
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : null}

                  {showTrips && finishedWaiting > 0 ? (
                    <>
                      <View style={styles.rowSep} />
                      <View style={styles.fieldRow}>
                        <Text testID="trip-gps-waiting" style={styles.gpsHint}>
                          {t("tripGps.waiting", { count: finishedWaiting })}
                        </Text>
                      </View>
                    </>
                  ) : null}

                  <View style={styles.rowSep} />
                </>
              ) : null}

              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>
                  {t("dayReport.travelTime")}
                </Text>
                <TextInput
                  style={styles.fieldInput}
                  value={travelHours}
                  onChangeText={setTravelHours}
                  placeholder="0"
                  placeholderTextColor={theme.content.placeholder}
                  keyboardType="decimal-pad"
                />
              </View>

              <View style={styles.rowSep} />

              <View style={styles.perDiemRow}>
                <Text style={[styles.fieldLabel, styles.perDiemLabel]}>
                  {t("dayReport.perDiem")}
                </Text>
                <Pills
                  values={PER_DIEM}
                  value={perDiem}
                  onChange={setPerDiem}
                  labelFor={(option) => t(`dayReport.perDiemOption.${option}`)}
                />
              </View>
            </View>

            {/* Photo of the day, straight onto the shift. */}
            <Text style={styles.sectionLabel}>{t("shifts.photos")}</Text>
            <View style={styles.card}>
              <TouchableOpacity
                style={styles.fieldRow}
                onPress={addPhoto}
                activeOpacity={0.7}
              >
                <Text style={styles.fieldLabel}>{t("dayReport.addPhoto")}</Text>
                <Text style={styles.photoCount}>
                  {photoCount > 0 ? String(photoCount) : ""}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Utlägg — receipts the worker paid for today. */}
            <Text style={styles.sectionLabel}>{t("dayReport.expenses")}</Text>
            <View style={styles.card}>
              <TouchableOpacity
                style={styles.fieldRow}
                onPress={pickReceipt}
                activeOpacity={0.7}
              >
                <Text style={styles.fieldLabel}>
                  {t("dayReport.addReceipt")}
                </Text>
                <Text style={styles.photoCount}>
                  {expenseTotal > 0 ? `${Math.round(expenseTotal)} kr` : ""}
                </Text>
              </TouchableOpacity>

              {receipt ? (
                <>
                  <View style={styles.rowSep} />
                  <View style={styles.fieldRow}>
                    <Text style={styles.fieldLabel}>
                      {t("dayReport.amount")}
                    </Text>
                    <TextInput
                      style={styles.fieldInput}
                      value={expenseAmount}
                      onChangeText={setExpenseAmount}
                      placeholder="0"
                      placeholderTextColor={theme.content.placeholder}
                      keyboardType="decimal-pad"
                    />
                  </View>

                  <View style={styles.rowSep} />
                  <View style={styles.fieldRow}>
                    <Text style={styles.fieldLabel}>
                      {t("dayReport.supplier")}
                    </Text>
                    <TextInput
                      style={styles.fieldInput}
                      value={expenseSupplier}
                      onChangeText={setExpenseSupplier}
                      placeholder={t("dayReport.supplier")}
                      placeholderTextColor={theme.content.placeholder}
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.saveExpense}
                    onPress={saveExpense}
                    disabled={savingExpense}
                    activeOpacity={0.85}
                  >
                    {savingExpense ? (
                      <ActivityIndicator color="#0785F4" size="small" />
                    ) : (
                      <Text style={styles.saveExpenseText}>
                        {t("dayReport.saveExpense")}
                      </Text>
                    )}
                  </TouchableOpacity>
                </>
              ) : null}
            </View>

            {/* 3 — the day in one line */}
            <Text style={styles.sectionLabel}>{t("dayReport.noteLabel")}</Text>
            <View style={styles.card}>
              <TextInput
                style={styles.note}
                value={dayNote}
                onChangeText={setDayNote}
                placeholder={t("dayReport.notePlaceholder")}
                placeholderTextColor={theme.content.placeholder}
                multiline
              />
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.saveButton}
              onPress={save}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveText}>{t("common.save")}</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
      <TripGpsIntroSheet
        visible={tripIntroVisible}
        onContinue={continueTripIntro}
        onClose={() => setTripIntroVisible(false)}
      />
    </View>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    pageContainer: {
      ...standardScreenContainer,
      backgroundColor: c.background,
      paddingBottom: 0,
    },
    flex: { flex: 1 },
    header: { ...standardScreenHeader },
    headerTitle: {
      color: c.textPrimary,
      fontSize: 17,
      fontWeight: "600",
      textAlign: "center",
      flex: 1,
    },
    headerSpacer: { width: 44 },
    content: { paddingBottom: 120 },
    subtitle: {
      color: c.textMuted,
      fontSize: 15,
      marginBottom: 12,
      paddingHorizontal: 16,
    },
    ataRow: { paddingHorizontal: 16, paddingVertical: 12 },
    saveExpense: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
    },
    saveExpenseText: { color: "#0785F4", fontSize: 15, fontWeight: "600" },
    photoCount: { color: c.textMuted, fontSize: 16 },
    copyLast: {
      minHeight: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.inputSurface,
      marginBottom: 4,
    },
    copyLastText: { color: "#0785F4", fontSize: 15, fontWeight: "600" },
    sectionLabel: {
      color: c.textMuted,
      fontSize: 13,
      marginBottom: 8,
      marginTop: 12,
      // Section headers line up with the card's own content, iOS-style.
      paddingHorizontal: 16,
    },
    card: {
      backgroundColor: c.surface,
      borderRadius: 20,
      overflow: "hidden",
      paddingVertical: 4,
    },
    // One line that scrolls sideways — pills never wrap (owner 04.12).
    pills: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    pill: {
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.inputSurface,
    },
    // Blue belongs to the one action on the screen (Spara). A chosen pill is a
    // state, not an action, so it reads in ink rather than competing with it.
    pillText: { color: c.textPrimary, fontSize: 15 },
    fieldRow: {
      minHeight: 56,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    fieldLabel: { color: c.textPrimary, fontSize: 16 },
    perDiemLabel: { paddingHorizontal: 16 },
    fieldInput: {
      flex: 1,
      textAlign: "right",
      color: c.textPrimary,
      fontSize: 16,
      paddingVertical: 0,
    },
    perDiemRow: { paddingTop: 12 },
    kmSum: { color: c.textMuted, fontSize: 16 },
    trip: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
    tripRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    tripInput: {
      flex: 1,
      height: size.control,
      borderRadius: radius.control,
      backgroundColor: c.inputSurface,
      paddingHorizontal: 16,
      paddingVertical: 0,
      color: c.textPrimary,
      fontSize: 16,
    },
    tripKm: { flex: 0, width: 88, textAlign: "right" },
    tripRemove: {
      width: size.control,
      height: size.control,
      alignItems: "center",
      justifyContent: "center",
    },
    odometerToggle: { minHeight: 32, justifyContent: "center" },
    odometerToggleText: { color: "#0785F4", fontSize: 15 },
    addTripText: { color: "#0785F4", fontSize: 16, fontWeight: "600" },
    tripMeta: { flexDirection: "row", alignItems: "center", gap: 8 },
    gpsTag: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.control,
      backgroundColor: tint("#0785F4"),
    },
    gpsTagText: { color: "#0785F4", fontSize: 12, fontWeight: "700" },
    gpsHint: { color: c.textMuted, fontSize: 13 },
    runningLabel: { flex: 1 },
    endTrip: {
      height: size.control,
      paddingHorizontal: 20,
      borderRadius: radius.control,
      // A secondary action: the one solid blue button stays Spara.
      backgroundColor: c.inputSurface,
      alignItems: "center",
      justifyContent: "center",
    },
    endTripText: { color: "#0785F4", fontSize: 15, fontWeight: "700" },
    rowSep: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.divider,
      marginLeft: 16,
    },
    note: {
      minHeight: 88,
      padding: 16,
      color: c.textPrimary,
      fontSize: 16,
      textAlignVertical: "top",
    },
    footer: {
      paddingBottom: 24,
      paddingTop: 8,
      backgroundColor: c.background,
    },
    saveButton: {
      height: size.control,
      borderRadius: radius.control,
      backgroundColor: "#0785F4",
      alignItems: "center",
      justifyContent: "center",
    },
    saveText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  });
