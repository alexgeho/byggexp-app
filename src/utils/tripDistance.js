// GPS-measured trips (körjournal) — the distance arithmetic, kept pure so it
// can be tested without a phone.
//
// The background task feeds every batch of fixes through `addFixes`. Only a
// running total and the last accepted fix are ever kept; the route itself is
// never stored. The first fix is remembered until the trip ends (for «Från»),
// then thrown away together with the rest.

import { round1 } from "./parseDecimal";

// A fix less precise than this says too little about where the car is.
export const MAX_ACCURACY_M = 50;
// A jump faster than this is the GPS, not the car.
export const MAX_SPEED_MPS = 200 / 3.6;

const EARTH_RADIUS_M = 6371000;
const toRadians = (deg) => (deg * Math.PI) / 180;

export const distanceMeters = (a, b) => {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) *
      Math.cos(toRadians(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

// expo-location LocationObject → the few numbers we use, or null when the fix
// is unusable (no coordinates, unknown or poor accuracy, no time).
export const toFix = (location) => {
  const coords = location?.coords;
  const latitude = Number(coords?.latitude);
  const longitude = Number(coords?.longitude);
  const accuracy = Number(coords?.accuracy);
  const timestamp = Number(location?.timestamp);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (!Number.isFinite(accuracy) || accuracy < 0) return null;
  if (accuracy > MAX_ACCURACY_M) return null;
  if (!Number.isFinite(timestamp)) return null;
  return { latitude, longitude, accuracy, timestamp };
};

// Fixes that disagree with the last point but agree with each other this
// many times in a row mean the last point was the outlier: re-anchor there.
export const REANCHOR_AFTER = 3;

const speedMps = (from, to) => {
  const seconds = (to.timestamp - from.timestamp) / 1000;
  return seconds > 0 ? distanceMeters(from, to) / seconds : Infinity;
};

const isMocked = (location) =>
  location?.mocked === true || location?.coords?.mocked === true;

// One fix onto the running state {startedAt, totalMeters, last, first,
// mockedCount?, pending?}.
// · a simulated (mock-location) fix is counted in mockedCount, never used;
// · a fix older than the trip's start (a cached fix) → ignored;
// · first usable fix → start point, nothing counted yet;
// · older than (or same time as) the last fix → ignored;
// · a move shorter than the fixes' accuracy is jitter → ignored (the last
//   point stays, so slow creeping still adds up once it exceeds the noise);
// · a move implying more than 200 km/h → not counted; if REANCHOR_AFTER such
//   fixes in a row agree with each other, the last point was the outlier and
//   the trip re-anchors on them without adding the jump;
// · otherwise the metres are added and the fix becomes the last point.
export const addFix = (state, location) => {
  if (isMocked(location)) {
    return { ...state, mockedCount: (Number(state?.mockedCount) || 0) + 1 };
  }
  const fix = toFix(location);
  if (!fix) return state;
  const startedAt = Date.parse(state?.startedAt);
  if (Number.isFinite(startedAt) && fix.timestamp < startedAt) return state;
  const totalMeters = Number(state?.totalMeters) || 0;
  const last = state?.last || null;
  if (!last) {
    return {
      ...state,
      totalMeters,
      last: fix,
      first: state?.first || {
        latitude: fix.latitude,
        longitude: fix.longitude,
      },
    };
  }
  if (fix.timestamp <= last.timestamp) return state;
  const meters = distanceMeters(last, fix);
  if (meters < Math.max(fix.accuracy, Number(last.accuracy) || 0)) return state;
  if (meters / ((fix.timestamp - last.timestamp) / 1000) > MAX_SPEED_MPS) {
    const pending = Array.isArray(state?.pending) ? state.pending : [];
    const previous = pending[pending.length - 1];
    const agrees = previous && speedMps(previous, fix) <= MAX_SPEED_MPS;
    const next = agrees ? [...pending, fix] : [fix];
    if (next.length >= REANCHOR_AFTER) {
      const { pending: _dropped, ...rest } = state;
      return { ...rest, last: fix };
    }
    return { ...state, pending: next };
  }
  const { pending: _dropped, ...rest } = state;
  return { ...rest, totalMeters: totalMeters + meters, last: fix };
};

// A batch from the OS, oldest first whatever order it came in.
export const addFixes = (state, locations = []) =>
  (Array.isArray(locations) ? locations : [])
    .slice()
    .sort((a, b) => Number(a?.timestamp) - Number(b?.timestamp))
    .reduce(addFix, state);

// Metres → km to 0.1, capped at the backend's 2 000 km a day.
export const metersToKm = (meters) =>
  Math.min(2000, round1((Number(meters) || 0) / 1000));

// expo-location reverse-geocode result → "Storgatan 1, Malmö" (or "").
export const addressLabel = (place) => {
  if (!place) return "";
  const street = [place.street, place.streetNumber]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(" ");
  const line = street || String(place.name ?? "").trim();
  const city = String(place.city ?? place.subregion ?? "").trim();
  if (!line || line === city) return city;
  return city ? `${line}, ${city}` : line;
};
