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

// One fix onto the running state {totalMeters, last, first}.
// · first usable fix → start point, nothing counted yet;
// · older than (or same time as) the last fix → ignored;
// · a move shorter than the fixes' accuracy is jitter → ignored (the last
//   point stays, so slow creeping still adds up once it exceeds the noise);
// · a move implying more than 200 km/h → ignored;
// · otherwise the metres are added and the fix becomes the last point.
export const addFix = (state, location) => {
  const fix = toFix(location);
  if (!fix) return state;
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
  const seconds = (fix.timestamp - last.timestamp) / 1000;
  if (seconds <= 0) return state;
  const meters = distanceMeters(last, fix);
  if (meters < Math.max(fix.accuracy, Number(last.accuracy) || 0)) return state;
  if (meters / seconds > MAX_SPEED_MPS) return state;
  return { ...state, totalMeters: totalMeters + meters, last: fix };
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
