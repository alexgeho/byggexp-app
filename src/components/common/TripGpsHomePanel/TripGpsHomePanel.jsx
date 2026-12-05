import React, { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useIsFocused } from "@react-navigation/native";

import useHiddenReportFields from "../../../hooks/useHiddenReportFields";
import { isoDate } from "../../../utils/dateLocale";
import { isTripsGpsSupported } from "../../../utils/tripsGpsSupport";
import { formatDecimal } from "../../../utils/parseDecimal";
import { projectService } from "../../../services/project.service";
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

// Körjournal on the home screen (owner 03.12). An order of type «Resa»
// (project.orderType "trip", set when the order is created) is driving, not
// site work: when the worker picks it, home has no timer, no Play and no
// camera — the km where the timer was and ONE round button in the middle that
// starts and ends a GPS trip. A trip may start before the day's shift: it is
// filed under the day and appears in that day's Dagens rapport.

const LIVE_KM_POLL_MS = 3000;

const isOpenShift = (shift) =>
  Boolean(shift?.id) && ["active", "paused"].includes(shift.status);

export const isTripProject = (project) => project?.orderType === "trip";

// The trip on home: whether trips are offered (the server keeps GPS trips —
// `tripsGps`, also remembered from any loaded shift — and the employer shows
// mileage), the running trip (picked up whenever home is in front: it runs on
// when the app is closed), and `toggle` for the round button. `introSheet` is
// the one-time explanation, rendered by home.
// `project`: the order picked on home; its planned route (route control,
// owner 05.12) is read fresh when the trip starts.
export function useHomeTrip(shift, { onEnded, project = null } = {}) {
  const { t } = useTranslation();
  const hiddenReportFields = useHiddenReportFields();
  const showMileage = !hiddenReportFields.includes("mileage");
  const [supported, setSupported] = useState(false);
  const [running, setRunning] = useState(null);
  const [busy, setBusy] = useState(false);
  const [introVisible, setIntroVisible] = useState(false);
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
          project: await freshProject(project),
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

  const end = async () => {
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

  const toggle = async () => {
    if (busy) return;
    if (isRunning) {
      await end();
      return;
    }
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

  return {
    available: isRunning || (supported && showMileage),
    running,
    busy,
    toggle,
    introSheet: (
      <TripGpsIntroSheet
        visible={introVisible}
        onContinue={continueIntro}
        onClose={() => setIntroVisible(false)}
      />
    ),
  };
}

// The order as the server has it now (its route may have been set since the
// list was loaded); offline, the one picked on home.
const freshProject = async (project) => {
  const id = project?._id || project?.id;
  if (!id || !isTripProject(project)) return project;
  try {
    return (await projectService.getById(id)) || project;
  } catch {
    return project;
  }
};

const pad2 = (n) => String(n).padStart(2, "0");
// 00:00:00 since the trip started.
export const tripElapsed = (running, now = Date.now()) => {
  const started = Date.parse(running?.startedAt);
  const seconds = Number.isFinite(started)
    ? Math.max(0, Math.floor((now - started) / 1000))
    : 0;
  return `${pad2(Math.floor(seconds / 3600))}:${pad2(
    Math.floor((seconds % 3600) / 60),
  )}:${pad2(seconds % 60)}`;
};

// Where the timer is on a «Resa» order: the km and, small under it, the time
// of the trip (owner 03.12) — no labels. Both dimmed before the trip. Off the
// planned route, one line says so (route control, owner 05.12: the driver
// knows the boss is told).
export function TripGpsHomeKm({ running, textColor }) {
  const { t } = useTranslation();
  const isRunning = Boolean(running);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!isRunning) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);
  return (
    <View style={styles.panel} testID="trip-home-km">
      <Text
        style={[styles.km, { color: textColor }, !isRunning && styles.kmIdle]}
        numberOfLines={1}
      >
        {`${formatDecimal(runningTripKm(running))} km`}
      </Text>
      <Text
        style={[styles.time, { color: textColor }, !isRunning && styles.kmIdle]}
        numberOfLines={1}
        testID="trip-home-time"
      >
        {tripElapsed(running, now)}
      </Text>
      {running?.route?.outside ? (
        <Text
          style={styles.offRoute}
          numberOfLines={1}
          testID="trip-home-off-route"
        >
          {t("tripGps.offRoute")}
        </Text>
      ) : null}
    </View>
  );
}
