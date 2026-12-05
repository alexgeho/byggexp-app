import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { Platform } from "react-native";

import i18n from "../i18n";
import api from "../services/api";
import { addFix, addressLabel, metersToKm } from "./tripDistance";
import { routeDeviation, routeStep } from "./tripRoute";

// Körjournal — the state of a GPS-measured trip («Starta resa (GPS)») and the
// one place that decides which location stream feeds it.
//
// ANDROID: NEVER TWO LOCATION STREAMS AT ONCE. expo-location's Android task
// consumer keeps the last delivered timestamp in a static shared by every
// location task and drops any fix not newer than it, so a second stream
// starves the shift geofence stream (`byggexp-shift-location`). Therefore:
// · while the geofence stream runs, the trip has no stream of its own — the
//   geofence task hands its fixes to feedTripFixes;
// · the trip's own stream (`byggexp-trip-gps`) runs only while the geofence
//   stream does not; backgroundGeofence calls beforeShiftStreamStart /
//   afterShiftStreamStop around its own start/stop to hand over.
// iOS has one CLLocationManager per task and no such conflict: the trip always
// has its own stream there (the geofence uses region monitoring anyway).
//
// Kept in AsyncStorage: the total metres and the last accepted fix (+ the first
// fix until the trip ends, for «Från»). The route is never stored — except, on
// a trip order with a planned route (route control, owner 05.12), the part
// driven outside its corridor (utils/tripRoute).

// Name is persisted by the OS task registry. Keep it stable.
export const TRIP_GPS_TASK = "byggexp-trip-gps";
export const TRIP_GPS_STATE_KEY = "tripGpsState";
// Ended trips waiting for their day report to be saved: [{id, shiftId,
// shiftDate, simulated, trip}]. A trip belongs to the shift it started on.
const TRIP_GPS_FINISHED_KEY = "tripGpsFinishedList";
// The geofence stream's task feeds a running trip (feedTripFixes) and
// backgroundGeofence calls the hand-over hooks below (owner's yes 29.11).
// false = fallback without the hooks: a GPS trip can't start on Android while
// the geofence stream runs.
export const SHIFT_STREAM_FEEDS_TRIPS = true;
// A trip nobody ended (forgotten in the car) ends itself after this.
const MAX_TRIP_MS = 12 * 60 * 60 * 1000;

const isAndroid = Platform.OS === "android";

// The task, the geofence feed and the screen all read-modify-write the state.
// Run them one at a time, so «Avsluta resa» can't be undone by a batch that
// read the state just before it was cleared.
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

const tripStreamOptions = (state) => ({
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
    notificationBody: state?.route
      ? i18n.t(
          "tripGps.serviceBodyRoute",
          "ByggExp räknar kilometer och följer den planerade rutten.",
        )
      : i18n.t(
          "tripGps.serviceBody",
          "ByggExp räknar kilometer för körjournalen. Rutten sparas inte.",
        ),
    notificationColor: "#052D50",
    killServiceOnDestroy: false,
  },
});

export const startOwnTripStream = async () => {
  if (await isStarted(TRIP_GPS_TASK)) return;
  await Location.startLocationUpdatesAsync(
    TRIP_GPS_TASK,
    tripStreamOptions(await readTripState()),
  );
};

export const stopOwnTripStream = async () => {
  if (!(await isStarted(TRIP_GPS_TASK))) return;
  await Location.stopLocationUpdatesAsync(TRIP_GPS_TASK).catch(() => {});
};

// --- Ended trips -----------------------------------------------------------

const readFinishedTrips = async () => {
  try {
    const raw = await AsyncStorage.getItem(TRIP_GPS_FINISHED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const writeFinishedTrips = (list) =>
  list.length
    ? AsyncStorage.setItem(TRIP_GPS_FINISHED_KEY, JSON.stringify(list))
    : AsyncStorage.removeItem(TRIP_GPS_FINISHED_KEY);

// A trip started from the home screen before the shift (no shiftId) belongs
// to the shift of its day.
export const finishedTripsFor = async (shiftId, shiftDate = null) =>
  (await readFinishedTrips()).filter(
    (entry) =>
      entry.shiftId === shiftId ||
      (!entry.shiftId && Boolean(shiftDate) && entry.shiftDate === shiftDate),
  );

export const removeFinishedTrips = (ids = []) =>
  withTripState(async () => {
    if (!ids.length) return;
    const list = await readFinishedTrips();
    await writeFinishedTrips(list.filter((entry) => !ids.includes(entry.id)));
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

// Ends `state` (already read under the lock): clears it, stops the trip's own
// stream, and files the trip under its shift. A trip with any simulated
// (mock-location) fix is no measurement: it is filed as a manual trip without
// km. `geocode: false` (from inside the geofence task, which must not wait on
// the network) files it with empty Från/Till. Returns the filed entry. Must
// run inside withTripState.
const finishLocked = async (
  state,
  { endedAt = new Date(), geocode = true } = {},
) => {
  await AsyncStorage.removeItem(TRIP_GPS_STATE_KEY).catch(() => {});
  await stopOwnTripStream();
  const [from, to] = geocode
    ? await Promise.all([placeLabel(state.first), placeLabel(state.last)])
    : ["", ""];
  const simulated = (Number(state.mockedCount) || 0) > 0;
  const entry = {
    id: `${state.startedAt}-${Math.random().toString(36).slice(2, 8)}`,
    shiftId: state.shiftId || null,
    shiftDate: state.shiftDate || null,
    simulated,
    trip: {
      from,
      to,
      source: simulated ? "manual" : "gps",
      gpsKm: simulated ? null : metersToKm(state.totalMeters),
      startedAt: state.startedAt,
      endedAt: endedAt.toISOString(),
      ...(!simulated && state.route
        ? { deviation: routeDeviation(state.route, endedAt) }
        : {}),
    },
  };
  // Leaving / coming back that never reached the server: one more try.
  if (state.route?.pendingEvents?.length)
    void sendRouteEvents(state.route.projectId, state.route.pendingEvents);
  await writeFinishedTrips([...(await readFinishedTrips()), entry]);
  return entry;
};

const expiredAt = (state) =>
  new Date(Date.parse(state.startedAt) + MAX_TRIP_MS);

const isTripExpired = (state, now = Date.now()) =>
  now - Date.parse(state?.startedAt) > MAX_TRIP_MS;

// A forgotten trip ends itself 12 h after it started.
export const expireTripIfStale = () =>
  withTripState(async () => {
    const state = await readTripState();
    if (!state || !isTripExpired(state)) return null;
    return finishLocked(state, { endedAt: expiredAt(state) });
  });

// The screen's «Avsluta resa». Returns the filed entry, or null.
export const finishRunningTrip = () =>
  withTripState(async () => {
    const state = await readTripState();
    if (!state) {
      await stopOwnTripStream();
      return null;
    }
    return finishLocked(state);
  });

// Fixes from either stream (the trip's own, or — on Android — the geofence
// stream's). Duplicates and older fixes are ignored by addFixes, so a fix seen
// by both during a hand-over counts once. Never throws. Resolves true while a
// trip runs, false when none does (any more), null on an error.
export const feedTripFixes = (locations) =>
  withTripState(async () => {
    const state = await readTripState();
    if (!state) return false;
    if (isTripExpired(state)) {
      await finishLocked(state, {
        endedAt: expiredAt(state),
        geocode: false,
      });
      return false;
    }
    if (!Array.isArray(locations) || !locations.length) return true;
    const next = addFixesWithRoute(state, locations);
    if (next !== state)
      await AsyncStorage.setItem(TRIP_GPS_STATE_KEY, JSON.stringify(next));
    if (next.route?.pendingEvents?.length) void flushRouteEvents();
    return true;
  }).catch(() => null);

// --- Route control (owner 05.12) ------------------------------------------

// Every accepted fix (the last point moved) is also checked against the
// planned route, with the metres it added.
export const addFixesWithRoute = (state, locations = []) =>
  (Array.isArray(locations) ? locations : [])
    .slice()
    .sort((a, b) => Number(a?.timestamp) - Number(b?.timestamp))
    .reduce((current, location) => {
      const after = addFix(current, location);
      if (!after?.route || !after.last || after.last === current.last)
        return after;
      const meters =
        (Number(after.totalMeters) || 0) - (Number(current.totalMeters) || 0);
      return { ...after, route: routeStep(after.route, after.last, meters) };
    }, state);

// POSTs the events; the ones the server got are returned. Never throws.
const sendRouteEvents = async (projectId, events = []) => {
  const sent = [];
  for (const event of events) {
    try {
      await api.post("/shifts/trip-route-event", { projectId, ...event });
      sent.push(event);
    } catch (error) {
      // 4xx: the server won't take it however often it's sent.
      const status = Number(error?.response?.status);
      if (status >= 400 && status < 500) sent.push(event);
      else break;
    }
  }
  return sent;
};

let flushing = false;
// Sends the running trip's queued events and forgets the ones that arrived.
// One flush at a time; the network call runs outside the state lock.
export const flushRouteEvents = async () => {
  if (flushing) return;
  flushing = true;
  try {
    const state = await readTripState();
    const route = state?.route;
    if (!route?.pendingEvents?.length) return;
    const sent = await sendRouteEvents(route.projectId, route.pendingEvents);
    if (!sent.length) return;
    await withTripState(async () => {
      const current = await readTripState();
      if (!current?.route) return;
      const keys = new Set(sent.map((e) => `${e.type}|${e.at}`));
      const pendingEvents = (current.route.pendingEvents || []).filter(
        (e) => !keys.has(`${e.type}|${e.at}`),
      );
      await AsyncStorage.setItem(
        TRIP_GPS_STATE_KEY,
        JSON.stringify({
          ...current,
          route: { ...current.route, pendingEvents },
        }),
      );
    });
  } catch {
    /* next fix tries again */
  } finally {
    flushing = false;
  }
};

// --- Android hand-over hooks, called from backgroundGeofence -----------------

// Right before the geofence stream starts: the trip's own stream gives way
// (the trip then continues through the geofence task's feed).
export const beforeShiftStreamStart = async () => {
  try {
    if (!isAndroid) return;
    if (!(await readTripState())) return;
    await stopOwnTripStream();
  } catch {
    /* never in the way of the geofence */
  }
};

// Right after the geofence stream stopped: a running trip gets its own stream
// back. (From the background Android won't start the foreground service; the
// stream then runs throttled until the app is opened.)
export const afterShiftStreamStop = async () => {
  try {
    if (!isAndroid) return;
    if (!(await readTripState())) return;
    await startOwnTripStream();
  } catch {
    /* never in the way of the geofence */
  }
};

// Logout: the trip and every ended, unsaved trip belong to that user.
export const clearTripsOnLogout = () =>
  withTripState(async () => {
    await AsyncStorage.removeItem(TRIP_GPS_STATE_KEY).catch(() => {});
    await AsyncStorage.removeItem(TRIP_GPS_FINISHED_KEY).catch(() => {});
    await stopOwnTripStream();
  }).catch(() => {});
