import { formatDecimal } from "./parseDecimal";

// THE number formatters of the app (owner 05.12: one formatter per kind —
// money and hours read the same on every screen). Dates: formatYmd /
// formatYmdTime in utils/dateLocale.

// Money, Swedish style whatever the app language (like dates, owner 23.11):
// "1 234,50 kr"; `whole` drops the öre for lists and cards ("1 234 kr").
// A foreign receipt keeps its own currency (55,00 EUR, not 55,00 kr).
export const formatMoney = (
  value,
  { whole = false, currency = "SEK" } = {},
) => {
  const digits = whole ? 0 : 2;
  const number = whole ? Math.round(Number(value) || 0) : Number(value) || 0;
  const formatted = new Intl.NumberFormat("sv-SE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(number);
  const code = String(currency || "SEK").toUpperCase();
  return `${formatted} ${code === "SEK" ? "kr" : code}`;
};

// Hours as they are reported and paid: one decimal with a comma, "7,5 h".
// `unit: false` for tight cells where the column already says hours ("7,5").
export const formatHours = (hours, { unit = true } = {}) => {
  const text = formatDecimal(hours);
  return unit ? `${text} h` : text;
};

// The same, from milliseconds (shift durations).
export const formatHoursMs = (ms = 0, options) =>
  formatHours((Number(ms) || 0) / 3600000, options);
