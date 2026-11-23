import i18n from "../i18n";

// Returns the active app language as a BCP-47 locale for date/time
// formatting. 'sv' and 'en' are valid Intl locales, so the language code
// can be used directly; falls back to English if unset.
export const getDateLocale = () => i18n.language || "en";

// Owner 23.11: dates are year-month-day everywhere (2026-11-23), whatever the
// phone or app language — never 11/23/2026, 23.11.2026 or "5 Aug 2025".
const pad2 = (n) => String(n).padStart(2, "0");
export const isoDate = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
export const isoDateTime = (date) =>
  `${isoDate(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

// "2026-11-23", or "" for an empty / invalid value.
export const formatYmd = (value) => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : isoDate(date);
};

// "2026-11-23 14:30", or "" for an empty / invalid value.
export const formatYmdTime = (value) => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : isoDateTime(date);
};

// Date for the billing (invoice/offer) create screens: "2026-11-23". Returns
// "" for empty input and echoes the raw value back if it isn't a valid date.
export const formatDisplayDate = (iso) => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return isoDate(date);
};

// Year-month-day date, or null when the value is missing, unparseable, or the Unix
// epoch fallback (a null/zero date commonly serialises to 1970-01-01). Lets
// callers hide the row entirely so "Invalid Date" / "1/1/1970" never render.
export const formatDateOrNull = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  // Epoch-ish dates (<= 1970) are almost always a missing value, not real data.
  if (date.getUTCFullYear() <= 1970) return null;
  return isoDate(date);
};
