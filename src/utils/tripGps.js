import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { Platform } from "react-native";

import { SHIFT_LOCATION_TASK } from "../tasks/shiftLocationUpdatesTask";
import { metersToKm } from "./tripDistance";
import { routeFromProject } from "./tripRoute";
import {
  SHIFT_STREAM_FEEDS_TRIPS,
  TRIP_GPS_STATE_KEY,
  expireTripIfStale,
  finishRunningTrip,
  finishedTripsFor,
  readTripState,
  removeFinishedTrips,
  startOwnTripStream,
  withTripState,
} from "./tripGpsState";

// Körjournal — «Starta resa (GPS)» / «Avsluta resa» for Dagens rapport.
// Which stream measures the trip is decided in tripGpsState (Android: never
// two location streams at once).

// startTripGps's error code: Android, the geofence stream runs and doesn't
// feed trips (SHIFT_STREAM_FEEDS_TRIPS) — a second stream would starve it.
export const TRIP_GPS_SHIFT_STREAM_BUSY = "shift-stream-busy";

// The explanation sheet is shown once, before the first trip.
const TRIP_GPS_INTRO_KEY = "tripGpsIntroSeenAt";

const isAndroid = Platform.OS === "android";

// Reduced accuracy fixes (iOS «Exact location» off) are kilometres wide.
const IMPRECISE_ACCURACY_M = 1000;
const PRECISION_PROBE_MS = 5000;

export const hasSeenTripIntro = async () =>
  Boolean(await AsyncStorage.getItem(TRIP_GPS_INTRO_KEY).catch(() => null));

export const markTripIntroSeen = () =>
  AsyncStorage.setItem(TRIP_GPS_INTRO_KEY, new Date().toISOString()).catch(
    () => {},
  );

const withTimeout = (promise, ms) => {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

// iOS doesn't report «Exact location» through expo-location's permission
// response (newer versions may: `ios.accuracy`), so a quick fix tells: with
// reduced accuracy it is about a kilometre wide or more.
const iosLocationImprecise = async (permission) => {
  if (permission?.ios?.accuracy === "reduced") return true;
  const fix = await withTimeout(
    Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    }).catch(() => null),
    PRECISION_PROBE_MS,
  );
  const accuracy = Number(fix?.coords?.accuracy);
  return Number.isFinite(accuracy) && accuracy >= IMPRECISE_ACCURACY_M;
};

// "granted" | "denied" | "imprecise". When-in-use is enough: Android keeps
// the stream alive with its foreground service, iOS with the background mode
// and the blue indicator. "Always" is asked for on iOS but a "no" there does
// not stop the trip. Approximate / reduced location can't measure a trip.
export const requestTripPermission = async () => {
  const permission = await Location.requestForegroundPermissionsAsync().catch(
    () => ({ status: "denied" }),
  );
  if (permission.status !== "granted") return "denied";
  if (isAndroid) {
    const current = await Location.getForegroundPermissionsAsync().catch(
      () => permission,
    );
    const accuracy =
      current?.android?.accuracy ?? permission?.android?.accuracy;
    return accuracy === "coarse" ? "imprecise" : "granted";
  }
  if (await iosLocationImprecise(permission)) return "imprecise";
  const background = await Location.getBackgroundPermissionsAsync().catch(
    () => ({ status: "denied", canAskAgain: false }),
  );
  if (background.status !== "granted" && background.canAskAgain !== false)
    await Location.requestBackgroundPermissionsAsync().catch(() => null);
  return "granted";
};

// The running trip ({startedAt, shiftId, shiftDate, totalMeters, …}) or
// null. A trip past 12 h is ended (and filed under its shift) first.
export const getRunningTrip = async () => {
  await expireTripIfStale().catch(() => null);
  return readTripState();
};

// The live km while a trip runs (no side effects, polled by the screen).
export const readRunningTrip = readTripState;

export const runningTripKm = (state) => metersToKm(state?.totalMeters);

// One trip at a time: a running trip is returned as it is. On Android, while
// the shift geofence stream runs the trip has no stream of its own — the
// geofence task feeds it.
// `project`: the trip order; with a planned route (project.tripRoute) the
// trip is checked against it (route control, owner 05.12).
export const startTripGps = ({
  shiftId = null,
  shiftDate = null,
  project = null,
} = {}) =>
  withTripState(async () => {
    const running = await readTripState();
    if (running) return running;
    const route = routeFromProject(project);
    const state = {
      startedAt: new Date().toISOString(),
      shiftId,
      shiftDate,
      totalMeters: 0,
      last: null,
      first: null,
      ...(route ? { route } : {}),
    };
    await AsyncStorage.setItem(TRIP_GPS_STATE_KEY, JSON.stringify(state));
    try {
      const fedByShiftStream =
        isAndroid &&
        (await Location.hasStartedLocationUpdatesAsync(
          SHIFT_LOCATION_TASK,
        ).catch(() => false));
      if (fedByShiftStream && !SHIFT_STREAM_FEEDS_TRIPS) {
        const busy = new Error("trip-gps-shift-stream");
        busy.code = TRIP_GPS_SHIFT_STREAM_BUSY;
        throw busy;
      }
      if (!fedByShiftStream) await startOwnTripStream();
    } catch (error) {
      await AsyncStorage.removeItem(TRIP_GPS_STATE_KEY).catch(() => {});
      throw error;
    }
    return state;
  });

// Ends the running trip and files it under the shift it started on. Returns
// {id, shiftId, shiftDate, simulated, trip} or null.
export const stopTripGps = finishRunningTrip;

// Ended trips waiting for this shift's report to be saved.
export const finishedTripsForShift = finishedTripsFor;

// Saved (or deliberately removed) on their report: forget them.
export const clearFinishedTrips = removeFinishedTrips;
