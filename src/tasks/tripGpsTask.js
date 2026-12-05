import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { AppState, Platform } from "react-native";

import { SHIFT_LOCATION_TASK } from "./shiftLocationUpdatesTask";
import {
  SHIFT_STREAM_FEEDS_TRIPS,
  TRIP_GPS_TASK,
  expireTripIfStale,
  feedTripFixes,
  flushRouteEvents,
  stopOwnTripStream,
} from "../utils/tripGpsState";

// Körjournal — the trip's own location stream («Starta resa (GPS)»).
//
// Separate from the shift geofence: its own task name, started and stopped by
// the worker. On Android it runs only while the geofence stream does not (see
// utils/tripGpsState — never two streams at once); while the geofence stream
// runs, that task feeds the trip instead. The batches only move a running
// total; the route is never stored.
export { TRIP_GPS_TASK };

// Android: the geofence stream started while this one ran. Two streams starve
// the geofence (shared timestamp in expo-location), so this one gives way at
// once — before using the batch.
const shiftStreamRuns = async () =>
  Platform.OS === "android" &&
  (await Location.hasStartedLocationUpdatesAsync(SHIFT_LOCATION_TASK).catch(
    () => false,
  ));

export const handleTripGpsUpdate = async ({ data, error } = {}) => {
  if (error) return;
  if (await shiftStreamRuns()) {
    await stopOwnTripStream().catch(() => {});
    // With the hooks in place the geofence task feeds the trip; without them
    // the trip only keeps what it had (fed nowhere until it is ended).
    if (!SHIFT_STREAM_FEEDS_TRIPS) return;
  }
  const running = await feedTripFixes(data?.locations);
  // No trip (ended elsewhere, or by the 12 h limit): the stream has no job.
  if (running === false) await stopOwnTripStream().catch(() => {});
};

TaskManager.defineTask(TRIP_GPS_TASK, handleTripGpsUpdate);

// A trip forgotten in the car ends itself after 12 h — checked at launch and
// every time the app comes to the foreground, as well as in the stream.
const expireOnForeground = (status) => {
  if (status !== "active") return;
  void expireTripIfStale().catch(() => {});
  // Route control: events that couldn't be sent from the background.
  void flushRouteEvents().catch(() => {});
};
expireOnForeground("active");
AppState.addEventListener?.("change", expireOnForeground);
