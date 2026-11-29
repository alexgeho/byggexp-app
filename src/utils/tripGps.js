import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { Platform } from "react-native";

import i18n from "../i18n";
import {
  TRIP_GPS_STATE_KEY,
  TRIP_GPS_TASK,
  readTripState,
  stopParkedTripStream,
  withTripState,
} from "../tasks/tripGpsTask";
import { SHIFT_LOCATION_TASK } from "../tasks/shiftLocationUpdatesTask";
import { addressLabel, metersToKm } from "./tripDistance";

// Körjournal — «Starta resa (GPS)» / «Avsluta resa» for Dagens rapport.
// The measuring itself happens in tasks/tripGpsTask; this module starts and
// stops it and turns the result into a trip.

// The explanation sheet is shown once, before the first trip.
export const TRIP_GPS_INTRO_KEY = "tripGpsIntroSeenAt";
// A trip that was ended but whose report was not saved yet: shown again when
// the same day report is reopened, cleared once it is saved.
export const TRIP_GPS_FINISHED_KEY = "tripGpsFinished";

const isAndroid = Platform.OS === "android";

const tripStreamOptions = () => ({
  accuracy: Location.Accuracy.High,
  distanceInterval: 25,
  deferredUpdatesInterval: 0,
  deferredUpdatesDistance: 0,
  activityType: Location.ActivityType?.AutomotiveNavigation,
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    // Read at start time: the language may have changed since launch.
    notificationTitle: i18n.t("tripGps.serviceTitle", "Resa registreras"),
    notificationBody: i18n.t(
      "tripGps.serviceBody",
      "ByggExp räknar kilometer för körjournalen. Rutten sparas inte.",
    ),
    notificationColor: "#052D50",
    killServiceOnDestroy: false,
  },
});

// Android: every location task with a foreground service shares ONE
// LocationTaskService, and stopping any of them takes the service out of the
// foreground — which would leave the shift geofence stream to Doze. So while
// the geofence stream runs, an ended trip is not stopped but "parked": a
// coarse, rare stream under the geofence's own notification text, whose
// updates the task ignores, and which switches itself off once the geofence
// stream is gone (stopParkedTripStream).
const parkedStreamOptions = () => ({
  accuracy: Location.Accuracy.Low,
  distanceInterval: 1000,
  timeInterval: 15 * 60 * 1000,
  foregroundService: {
    notificationTitle: i18n.t(
      "geofence.serviceTitle",
      "Arbetspasset följer platsen",
    ),
    notificationBody: i18n.t(
      "geofence.serviceBody",
      "ByggExp stämplar in och ut när du kommer till och lämnar arbetsplatsen.",
    ),
    notificationColor: "#052D50",
    killServiceOnDestroy: false,
  },
});

const isStarted = (task) =>
  Location.hasStartedLocationUpdatesAsync(task).catch(() => false);

const stopTripUpdates = async () => {
  if (!(await isStarted(TRIP_GPS_TASK))) return;
  if (isAndroid && (await isStarted(SHIFT_LOCATION_TASK))) {
    await Location.startLocationUpdatesAsync(
      TRIP_GPS_TASK,
      parkedStreamOptions(),
    ).catch(() => {});
    return;
  }
  await Location.stopLocationUpdatesAsync(TRIP_GPS_TASK).catch(() => {});
};

export const hasSeenTripIntro = async () =>
  Boolean(await AsyncStorage.getItem(TRIP_GPS_INTRO_KEY).catch(() => null));

export const markTripIntroSeen = () =>
  AsyncStorage.setItem(TRIP_GPS_INTRO_KEY, new Date().toISOString()).catch(
    () => {},
  );

// When-in-use is enough: Android keeps the stream alive with its foreground
// service, iOS with the background mode and the blue location indicator.
// "Always" is asked for on iOS (it keeps the stream going more reliably) but
// a "no" there does not stop the trip.
export const requestTripPermission = async () => {
  const { status } = await Location.requestForegroundPermissionsAsync().catch(
    () => ({ status: "denied" }),
  );
  if (status !== "granted") return false;
  if (!isAndroid) {
    const background = await Location.getBackgroundPermissionsAsync().catch(
      () => ({ status: "denied", canAskAgain: false }),
    );
    if (background.status !== "granted" && background.canAskAgain !== false)
      await Location.requestBackgroundPermissionsAsync().catch(() => null);
  }
  return true;
};

// The running trip ({startedAt, totalMeters, …}) or null. A stream left
// parked with no trip is switched off here too, once it's no longer needed.
export const getRunningTrip = () =>
  withTripState(async () => {
    const state = await readTripState();
    if (!state) await stopParkedTripStream().catch(() => {});
    return state;
  });

// The live km while a trip runs (no side effects, polled by the screen).
export const readRunningTrip = readTripState;

export const runningTripKm = (state) => metersToKm(state?.totalMeters);

// One trip at a time: a running trip is returned as it is.
export const startTripGps = ({ shiftId = null } = {}) =>
  withTripState(async () => {
    const running = await readTripState();
    if (running) return running;
    const state = {
      startedAt: new Date().toISOString(),
      shiftId,
      totalMeters: 0,
      last: null,
      first: null,
    };
    await AsyncStorage.setItem(TRIP_GPS_STATE_KEY, JSON.stringify(state));
    try {
      await Location.startLocationUpdatesAsync(
        TRIP_GPS_TASK,
        tripStreamOptions(),
      );
    } catch (error) {
      await AsyncStorage.removeItem(TRIP_GPS_STATE_KEY).catch(() => {});
      throw error;
    }
    return state;
  });

const placeLabel = async (point) => {
  if (!point) return "";
  try {
    const places = await Location.reverseGeocodeAsync({
      latitude: point.latitude,
      longitude: point.longitude,
    });
    return addressLabel(Array.isArray(places) ? places[0] : null);
  } catch {
    return "";
  }
};

// Stops the stream and forgets every coordinate. Returns what becomes the
// trip: {from, to, gpsKm, startedAt, endedAt}, or null when nothing ran.
export const stopTripGps = async () => {
  const state = await withTripState(async () => {
    const current = await readTripState();
    await AsyncStorage.removeItem(TRIP_GPS_STATE_KEY).catch(() => {});
    return current;
  });
  await stopTripUpdates();
  if (!state) return null;
  const [from, to] = await Promise.all([
    placeLabel(state.first),
    placeLabel(state.last),
  ]);
  return {
    from,
    to,
    gpsKm: metersToKm(state.totalMeters),
    startedAt: state.startedAt,
    endedAt: new Date().toISOString(),
  };
};

// The ended trip waiting for its report to be saved.
export const keepFinishedTrip = (shiftId, trip) =>
  AsyncStorage.setItem(
    TRIP_GPS_FINISHED_KEY,
    JSON.stringify({ shiftId, trip }),
  ).catch(() => {});

export const takeFinishedTrip = async (shiftId) => {
  try {
    const raw = await AsyncStorage.getItem(TRIP_GPS_FINISHED_KEY);
    const stored = raw ? JSON.parse(raw) : null;
    return stored && stored.shiftId === shiftId ? stored.trip : null;
  } catch {
    return null;
  }
};

// Only this day's: an unsaved trip of another day stays waiting for it.
export const clearFinishedTrip = async (shiftId) => {
  if (!(await takeFinishedTrip(shiftId))) return;
  await AsyncStorage.removeItem(TRIP_GPS_FINISHED_KEY).catch(() => {});
};
