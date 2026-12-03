import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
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
import { styles } from "./TripGpsHomePanel.styles";

// Körjournal from the home screen (owner 03.12: «начал дорогу — запустил,
// приехал — закрыл, видим км»; then «под заказом выбираешь: поездка или
// работа на объекте — в поездке круглые кнопки пропадают»). Home has an
// «Arbete · Resa» switch under the project; on «Resa» this panel stands where
// Play and the camera were (nobody takes photos while driving): the km, large,
// and one wide button — «Starta resa», then «Avsluta resa». A trip may start
// before the shift: it is filed under the day and appears in that day's
// Dagens rapport.

const LIVE_KM_POLL_MS = 3000;

const isOpenShift = (shift) =>
  Boolean(shift?.id) && ["active", "paused"].includes(shift.status);

// Whether home offers trips: the server keeps GPS trips (`tripsGps`, also
// remembered from any loaded shift) and the employer shows mileage. And the
// running trip, picked up again whenever home is in front (it runs on when the
// app is closed).
export function useHomeTrip(shift) {
  const hiddenReportFields = useHiddenReportFields();
  const showMileage = !hiddenReportFields.includes("mileage");
  const [supported, setSupported] = useState(false);
  const [running, setRunning] = useState(null);
  const focused = useIsFocused();

  useEffect(() => {
    if (shift?.tripsGps === true) {
      setSupported(true);
      return;
    }
    isTripsGpsSupported()
      .then((value) => setSupported(value))
      .catch(() => {});
  }, [shift?.tripsGps, focused]);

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
    if (!isRunning) return undefined;
    const timer = setInterval(() => {
      readRunningTrip()
        .then((state) => setRunning(state))
        .catch(() => {});
    }, LIVE_KM_POLL_MS);
    return () => clearInterval(timer);
  }, [isRunning]);

  return {
    available: isRunning || (supported && showMileage),
    running,
    setRunning,
  };
}

export function TripGpsHomePanel({
  shift,
  trip,
  onEnded,
  textColor,
  buttonColor,
  buttonTextColor,
}) {
  const { t } = useTranslation();
  const { running, setRunning } = trip;
  const [busy, setBusy] = useState(false);
  const [introVisible, setIntroVisible] = useState(false);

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

  const end = useCallback(async () => {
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
  }, [busy, onEnded, setRunning, t]);

  const isRunning = Boolean(running);

  return (
    <View style={styles.panel} testID="trip-home-panel">
      <Text style={[styles.label, { color: textColor }]}>
        {isRunning ? t("tripGps.homeRunning") : t("tripGps.homeReady")}
      </Text>
      <Text
        style={[styles.km, { color: textColor }, !isRunning && styles.kmIdle]}
        numberOfLines={1}
      >
        {`${formatDecimal(runningTripKm(running))} km`}
      </Text>
      <Pressable
        onPress={isRunning ? end : start}
        disabled={busy}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: buttonColor },
          pressed && styles.pressed,
        ]}
        testID={isRunning ? "trip-home-end" : "trip-home-start"}
      >
        {busy ? (
          <ActivityIndicator color={buttonTextColor} size="small" />
        ) : (
          <Text style={[styles.buttonText, { color: buttonTextColor }]}>
            {isRunning ? t("tripGps.end") : t("tripGps.homeStart")}
          </Text>
        )}
      </Pressable>
      <TripGpsIntroSheet
        visible={introVisible}
        onContinue={continueIntro}
        onClose={() => setIntroVisible(false)}
      />
    </View>
  );
}
