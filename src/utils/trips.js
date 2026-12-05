// Körjournal — the day's car trips in Dagens rapport.
//
// The form keeps every field as typed text; these helpers turn it into the
// backend's `trips` ({from, to, purpose, km, odometerStart?, odometerEnd?},
// max 20) and the day's travelKm, which is always the sum of the trips so an
// older backend that drops `trips` still stores the right kilometres.
//
// A trip measured by the phone (Starta resa (GPS)) also carries source "gps",
// gpsKm (what the phone counted) and startedAt/endedAt. Its km field stays
// editable; gpsKm is kept as measured. A copied trip is never a measurement:
// copies are always manual.

import { parseDecimal, round1 } from "./parseDecimal";

export const MAX_TRIPS = 20;
// More than this in one day is a typo, not a trip (the day card caps km too).
export const MAX_DAY_KM = 2000;

const hasValue = (value) => String(value ?? "").trim() !== "";
const num = (value) => parseDecimal(value) ?? 0;

// Odometer difference (slut − start), or null when it can't be read.
const odometerKm = (trip = {}) => {
  if (!hasValue(trip.odometerStart) || !hasValue(trip.odometerEnd)) return null;
  const diff = num(trip.odometerEnd) - num(trip.odometerStart);
  return diff > 0 ? diff : null;
};

// One rule for the km of a trip, used for the sum, the saved trip and the
// field: the km field when it holds a value (typed, or filled from the
// odometer by editTrip); only an empty km field falls back to the odometer.
export const tripKm = (trip = {}) =>
  hasValue(trip.km) ? num(trip.km) : (odometerKm(trip) ?? 0);

// The day's kilometres, rounded to 0.1 like the backend does.
export const sumTripsKm = (trips = []) =>
  round1(
    (Array.isArray(trips) ? trips : []).reduce(
      (sum, trip) => sum + tripKm(trip),
      0,
    ),
  );

// Measured by the phone: source "gps" with a measured distance.
export const isGpsTrip = (trip = {}) =>
  trip?.source === "gps" &&
  trip?.gpsKm !== null &&
  trip?.gpsKm !== undefined &&
  Number.isFinite(Number(trip.gpsKm));

// The km field no longer says what the phone measured → «GPS: 12,3 km».
export const gpsKmDiffers = (trip = {}) =>
  isGpsTrip(trip) && round1(tripKm(trip)) !== round1(trip.gpsKm);

// A trip with neither km nor odometer says nothing to Skatteverket: dropped.
export const isEmptyTrip = (trip = {}) =>
  tripKm(trip) <= 0 &&
  !hasValue(trip.odometerStart) &&
  !hasValue(trip.odometerEnd);

// Form rows → the API shape. Km-less rows are dropped, text trimmed, numbers
// parsed; the odometer is sent only when it was typed, as whole numbers.
export const tripsForSave = (trips = []) =>
  (Array.isArray(trips) ? trips : [])
    .filter((trip) => !isEmptyTrip(trip))
    .slice(0, MAX_TRIPS)
    .map((trip) => {
      const out = {
        from: String(trip.from ?? "").trim(),
        to: String(trip.to ?? "").trim(),
        purpose: String(trip.purpose ?? "").trim(),
        km: round1(tripKm(trip)),
      };
      if (hasValue(trip.odometerStart))
        out.odometerStart = Math.round(num(trip.odometerStart));
      if (hasValue(trip.odometerEnd))
        out.odometerEnd = Math.round(num(trip.odometerEnd));
      if (isGpsTrip(trip)) {
        out.source = "gps";
        out.gpsKm = round1(trip.gpsKm);
        out.startedAt = trip.startedAt || null;
        out.endedAt = trip.endedAt || null;
        // Route control (owner 05.12): the part driven off the planned route.
        if (trip.deviation) out.deviation = trip.deviation;
      }
      return out;
    });

let keySeq = 0;
const nextKey = () => {
  keySeq += 1;
  return `trip-${keySeq}`;
};

const asText = (value) =>
  value === null || value === undefined || value === "" ? "" : String(value);
const kmText = (value) => (value ? String(value).replace(".", ",") : "");

// The manual trip's GPS fields — every row carries them.
const MANUAL = {
  source: "manual",
  gpsKm: null,
  startedAt: null,
  endedAt: null,
};

// API trips (shift.trips / last-report trips) → form rows. `withOdometer:
// false` leaves the odometer out (repeating yesterday's trips: the readings
// are never the same two days running). `asCopy: true` turns GPS trips into
// manual ones: copying a measured trip is not a measurement.
export const tripsToForm = (
  trips = [],
  { withOdometer = true, asCopy = false } = {},
) =>
  (Array.isArray(trips) ? trips : []).slice(0, MAX_TRIPS).map((trip) => ({
    key: nextKey(),
    from: asText(trip?.from),
    to: asText(trip?.to),
    purpose: asText(trip?.purpose),
    km: kmText(trip?.km),
    kmFromOdometer: false,
    odometerStart: withOdometer ? asText(trip?.odometerStart) : "",
    odometerEnd: withOdometer ? asText(trip?.odometerEnd) : "",
    ...(!asCopy && isGpsTrip(trip)
      ? {
          source: "gps",
          gpsKm: round1(trip.gpsKm),
          startedAt: trip.startedAt || null,
          endedAt: trip.endedAt || null,
          deviation: trip.deviation || null,
        }
      : MANUAL),
  }));

// A new row: to the project's address, on the project's errand. The first
// trip of a day that already has km typed starts with those km.
export const newTrip = ({ address = "", projectName = "", km = 0 } = {}) => ({
  key: nextKey(),
  from: "",
  to: address || "",
  purpose: projectName || "",
  km: km > 0 ? kmText(round1(km)) : "",
  kmFromOdometer: false,
  odometerStart: "",
  odometerEnd: "",
  ...MANUAL,
});

// A row for a trip the phone just measured. Ärende is left for the worker.
// A trip without a measurement (gpsKm null: the location was simulated)
// becomes a manual row whose km the worker types.
export const newGpsTrip = ({
  from = "",
  to = "",
  gpsKm = 0,
  startedAt = null,
  endedAt = null,
  purpose = "",
  deviation = null,
} = {}) => {
  const measured = gpsKm !== null && gpsKm !== undefined;
  return {
    key: nextKey(),
    from,
    to,
    purpose,
    km: measured ? kmText(round1(gpsKm)) : "",
    kmFromOdometer: false,
    odometerStart: "",
    odometerEnd: "",
    ...(measured
      ? {
          source: "gps",
          gpsKm: round1(gpsKm),
          startedAt,
          endedAt,
          deviation: deviation || null,
        }
      : MANUAL),
  };
};

// Apply one field edit to a trip row. Km typed by hand is the worker's and
// the odometer never overwrites it; an odometer edit fills km only while km
// is empty or was itself filled by the odometer (the same rule as tripKm:
// odometer km only where no km was typed). Odometer readings are whole
// numbers.
export const editTrip = (trip, field, value) => {
  if (field === "km") return { ...trip, km: value, kmFromOdometer: false };
  if (field !== "odometerStart" && field !== "odometerEnd")
    return { ...trip, [field]: value };
  const next = { ...trip, [field]: String(value ?? "").replace(/\D/g, "") };
  if (hasValue(trip.km) && !trip.kmFromOdometer) return next;
  const diff = odometerKm(next);
  return diff === null
    ? { ...next, km: "", kmFromOdometer: false }
    : { ...next, km: kmText(round1(diff)), kmFromOdometer: true };
};

// Day card (Arbetspass): travelKm goes in the payload only when the worker
// changed the km — an untouched day keeps its trips and their exact sum.
export const kmPatch = (km, savedKm) =>
  round1(km) === round1(savedKm) ? {} : { travelKm: round1(km) };

// Whether any shift of a day carries trips — then its km is their sum.
export const dayHasTrips = (day) =>
  (day?.shifts || []).some(
    (shift) => Array.isArray(shift.trips) && shift.trips.length > 0,
  );
