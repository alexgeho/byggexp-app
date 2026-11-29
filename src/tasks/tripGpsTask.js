import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import { addFixes } from "../utils/tripDistance";
import { SHIFT_LOCATION_TASK } from "./shiftLocationUpdatesTask";

// Körjournal — a trip measured by the phone («Starta resa (GPS)»).
//
// A separate location stream from the shift geofence: started by the worker,
// stopped by the worker, never touching the geofence's tasks or state. Each
// batch of fixes only moves a running total in AsyncStorage (last accepted
// fix + metres; the first fix until the trip ends, for «Från»). The route is
// never stored and never leaves the phone — only km and the two addresses do,
// once the worker saves the day report.
//
// Name is persisted by the OS task registry. Keep it stable.
export const TRIP_GPS_TASK = "byggexp-trip-gps";
export const TRIP_GPS_STATE_KEY = "tripGpsState";

// The task and the screen both read-modify-write the state. Run them one at
// a time, so «Avsluta resa» can't be undone by a batch that read the state
// just before it was cleared.
let queue = Promise.resolve();
export const withTripState = (fn) => {
  const run = queue.then(() => fn());
  queue = run.catch(() => {});
  return run;
};

export const readTripState = async () => {
  try {
    const raw = await AsyncStorage.getItem(TRIP_GPS_STATE_KEY);
    const state = raw ? JSON.parse(raw) : null;
    return state && state.startedAt ? state : null;
  } catch {
    return null;
  }
};

const isStarted = (task) =>
  Location.hasStartedLocationUpdatesAsync(task).catch(() => false);

// No trip running but the stream still delivers: it was parked on Android to
// keep the geofence's foreground service alive (see tripGps.stopTripUpdates).
// Once the geofence stream is gone too — or on iOS, where nothing is shared —
// switch it off.
export const stopParkedTripStream = async () => {
  if (!(await isStarted(TRIP_GPS_TASK))) return;
  if (Platform.OS === "android" && (await isStarted(SHIFT_LOCATION_TASK)))
    return;
  await Location.stopLocationUpdatesAsync(TRIP_GPS_TASK).catch(() => {});
};

export const handleTripGpsUpdate = ({ data, error } = {}) =>
  withTripState(async () => {
    if (error) return;
    const state = await readTripState();
    if (!state) {
      await stopParkedTripStream();
      return;
    }
    const locations = data?.locations;
    if (!Array.isArray(locations) || !locations.length) return;
    const next = addFixes(state, locations);
    if (next === state) return;
    await AsyncStorage.setItem(TRIP_GPS_STATE_KEY, JSON.stringify(next));
  });

TaskManager.defineTask(TRIP_GPS_TASK, handleTripGpsUpdate);
