// The app's one number reader for typed fields: "7,5" and "7.5" are both 7.5,
// anything a keyboard slips in besides digits and the separator is ignored.
// Blank (or nothing readable) is null, so a caller can tell "not set" from 0:
// `parseDecimal(v) ?? 0` where blank means zero.
export const parseDecimal = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const normalized = String(value ?? "")
    .replace(",", ".")
    .replace(/[^\d.]/g, "");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

// Rounded to 0.1 — kilometres everywhere (trips, day card, backend).
export const round1 = (value) => Math.round((Number(value) || 0) * 10) / 10;

// A decimal for display the Swedish way: 11.5 → "11,5".
export const formatDecimal = (value) => String(round1(value)).replace(".", ",");
