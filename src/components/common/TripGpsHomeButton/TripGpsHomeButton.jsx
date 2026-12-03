import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTranslation } from "react-i18next";
import { useIsFocused } from "@react-navigation/native";

import useHiddenReportFields from "../../../hooks/useHiddenReportFields";
import { isoDate } from "../../../utils/dateLocale";
import { isTripsGpsSupported } from "../../../utils/tripsGpsSupport";
import { formatDecimal } from "../../../utils/parseDecimal";
import {
  TRIP_GPS_SHIFT_STREAM_BUSY,
  getRunningTrip,
  hasSeenTripIntro,
  markTripIntroSeen,
  readRunningTrip,
  requestTripPermission,
  runningTripKm,
  startTripGps,
  stopTripGps,
} from "../../../utils/tripGps";
import { TripGpsIntroSheet } from "../TripGpsIntroSheet/TripGpsIntroSheet";
import { styles } from "./TripGpsHomeButton.styles";

// Körjournal from the home screen (owner 03.12: «начал дорогу — запустил,
// приехал — закрыл, видим км»). One tap starts a GPS trip, before the shift
// too. While it runs the home hides Play and the camera (nobody takes photos
// while driving) and this block takes their place: the km, large, and a wide
// «Avsluta resa». The ended trip is filed under the shift (or, before the
// shift, under the day) and appears in that day's Dagens rapport.

const LIVE_KM_POLL_MS = 3000;

const isOpenShift = (shift) =>
  Boolean(shift?.id) && ["active", "paused"].includes(shift.status);

export function TripGpsHomeButton({
  shift,
  onEnded,
  onRunningChange,
  surfaceColor,
  textColor,
  endButtonColor,
  endTextColor,
  style,
}) {
  const { t } = useTranslation();
  const hiddenReportFields = useHiddenReportFields();
  const showMileage = !hiddenReportFields.includes("mileage");
  const [supported, setSupported] = useState(false);
  const [running, setRunning] = useState(null);
  const [busy, setBusy] = useState(false);
  const [introVisible, setIntroVisible] = useState(false);
  const focused = useIsFocused();

  // Shown once this server is known to keep GPS trips (remembered from any
  // loaded shift by the shift service).
  useEffect(() => {
    if (shift?.tripsGps === true) {
      setSupported(true);
      return;
    }
    isTripsGpsSupported()
      .then((value) => setSupported(value))
      .catch(() => {});
  }, [shift?.tripsGps, focused]);

  // A trip keeps running when the app is closed: pick it up again.
  useEffect(() => {
    if (!focused) return undefined;
    let active = true;
    getRunningTrip()
      .then((state) => {
        if (active) setRunning(state);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [focused]);

  const isRunning = Boolean(running);
  useEffect(() => {
    onRunningChange?.(isRunning);
  }, [isRunning, onRunningChange]);

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(() => {
      readRunningTrip()
        .then((state) => setRunning(state))
        .catch(() => {});
    }, LIVE_KM_POLL_MS);
    return () => clearInterval(timer);
  }, [isRunning]);

  const begin = async () => {
    setBusy(true);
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
      const open = isOpenShift(shift);
      setRunning(
        await startTripGps({
          shiftId: open ? shift.id : null,
          shiftDate: (open && shift.shiftDate) || isoDate(new Date()),
        }),
      );
    } catch (error) {
      if (error?.code === TRIP_GPS_SHIFT_STREAM_BUSY) {
        Alert.alert(t("tripGps.startFailed"), t("tripGps.shiftStreamBusy"));
        return;
      }
      console.error("Failed to start GPS trip:", error);
      Alert.alert(t("common.error"), t("tripGps.startFailed"));
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (busy) return;
    if (!(await hasSeenTripIntro())) {
      setIntroVisible(true);
      return;
    }
    await begin();
  };

  const continueIntro = async () => {
    setIntroVisible(false);
    await markTripIntroSeen();
    await begin();
  };

  const onEnd = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const entry = await stopTripGps();
      setRunning(null);
      if (entry?.simulated)
        Alert.alert(t("tripGps.simulatedTitle"), t("tripGps.simulatedBody"));
      if (entry) onEnded?.(entry);
    } catch (error) {
      console.error("Failed to end GPS trip:", error);
    } finally {
      setBusy(false);
    }
  };

  if (!isRunning && !(supported && showMileage)) return null;

  const km = formatDecimal(runningTripKm(running));

  return (
    <>
      {isRunning ? (
        <View style={styles.running} testID="trip-home-running">
          <Text style={[styles.runningLabel, { color: textColor }]}>
            {t("tripGps.homeRunning")}
          </Text>
          <Text
            style={[styles.runningKm, { color: textColor }]}
            numberOfLines={1}
          >
            {`${km} km`}
          </Text>
          <Pressable
            onPress={onEnd}
            disabled={busy}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.endButton,
              { backgroundColor: endButtonColor },
              pressed && styles.pressed,
            ]}
            testID="trip-home-end"
          >
            {busy ? (
              <ActivityIndicator color={endTextColor} size="small" />
            ) : (
              <Text style={[styles.endText, { color: endTextColor }]}>
                {t("tripGps.end")}
              </Text>
            )}
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={start}
          disabled={busy}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.bar,
            styles.startBar,
            { backgroundColor: surfaceColor },
            style,
            pressed && styles.pressed,
          ]}
          testID="trip-home-start"
        >
          {busy ? (
            <ActivityIndicator color={textColor} size="small" />
          ) : (
            <>
              <Icon name="navigation" size={18} color={textColor} />
              <Text style={[styles.startText, { color: textColor }]}>
                {t("tripGps.start")}
              </Text>
            </>
          )}
        </Pressable>
      )}
      <TripGpsIntroSheet
        visible={introVisible}
        onContinue={continueIntro}
        onClose={() => setIntroVisible(false)}
      />
    </>
  );
}
