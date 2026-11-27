// Körjournal — the day's car trips in Dagens rapport.
//
// The form keeps every field as typed text; these helpers turn it into the
// backend's `trips` ({from, to, purpose, km, odometerStart?, odometerEnd?},
// max 20) and the day's travelKm, which is always the sum of the trips so an
// older backend that drops `trips` still stores the right kilometres.

export const MAX_TRIPS = 20;

// Accepts a comma or a dot; blank or junk is 0.
export const parseNumber = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = Number(
    String(value ?? "")
      .replace(",", ".")
      .replace(/[^\d.]/g, ""),
  );
  return Number.isFinite(parsed) ? parsed : 0;
};

const hasValue = (value) => String(value ?? "").trim() !== "";

const round1 = (value) => Math.round(value * 10) / 10;

// Kilometres of one trip: the typed km, or — when none was typed — the
// odometer difference (slut − start), never negative.
export const tripKm = (trip = {}) => {
  const km = parseNumber(trip.km);
  if (km > 0) return km;
  if (hasValue(trip.odometerStart) && hasValue(trip.odometerEnd)) {
    const diff =
      parseNumber(trip.odometerEnd) - parseNumber(trip.odometerStart);
    return diff > 0 ? diff : 0;
  }
  return 0;
};

// The day's kilometres, rounded to 0.1 like the backend does.
export const sumTripsKm = (trips = []) =>
  round1(
    (Array.isArray(trips) ? trips : []).reduce(
      (sum, trip) => sum + tripKm(trip),
      0,
    ),
  );

// A row the worker added and never filled in is not a trip.
export const isBlankTrip = (trip = {}) =>
  !["from", "to", "purpose", "km", "odometerStart", "odometerEnd"].some(
    (field) => hasValue(trip[field]),
  );

// Form rows → the API shape. Blank rows are dropped, text trimmed, numbers
// parsed; the odometer is sent only when it was typed.
export const tripsForSave = (trips = []) =>
  (Array.isArray(trips) ? trips : [])
    .filter((trip) => !isBlankTrip(trip))
    .slice(0, MAX_TRIPS)
    .map((trip) => {
      const out = {
        from: String(trip.from ?? "").trim(),
        to: String(trip.to ?? "").trim(),
        purpose: String(trip.purpose ?? "").trim(),
        km: round1(tripKm(trip)),
      };
      if (hasValue(trip.odometerStart))
        out.odometerStart = parseNumber(trip.odometerStart);
      if (hasValue(trip.odometerEnd))
        out.odometerEnd = parseNumber(trip.odometerEnd);
      return out;
    });

let keySeq = 0;
const nextKey = () => {
  keySeq += 1;
  return `trip-${keySeq}`;
};

const asText = (value) =>
  value === null || value === undefined || value === "" ? "" : String(value);

// API trips (shift.trips / last-report trips) → form rows.
export const tripsToForm = (trips = []) =>
  (Array.isArray(trips) ? trips : []).slice(0, MAX_TRIPS).map((trip) => ({
    key: nextKey(),
    from: asText(trip?.from),
    to: asText(trip?.to),
    purpose: asText(trip?.purpose),
    km: trip?.km ? String(trip.km) : "",
    odometerStart: asText(trip?.odometerStart),
    odometerEnd: asText(trip?.odometerEnd),
  }));

// A new row: to the project's address, on the project's errand.
export const newTrip = ({ address = "", projectName = "" } = {}) => ({
  key: nextKey(),
  from: "",
  to: address || "",
  purpose: projectName || "",
  km: "",
  odometerStart: "",
  odometerEnd: "",
});

// After an odometer edit: when both ends are typed and slut > start, the km
// follows the difference.
export const withOdometerKm = (trip) => {
  if (!hasValue(trip.odometerStart) || !hasValue(trip.odometerEnd)) return trip;
  const diff = parseNumber(trip.odometerEnd) - parseNumber(trip.odometerStart);
  return diff > 0 ? { ...trip, km: String(round1(diff)) } : trip;
};
