import { formatYmdTime, isoDate } from "./dateLocale";

// Dagbok (site diary) — the pure bits of the app screens: form <-> entry,
// the prefill merge and the text lines of a day card.

// The text fields of a day, in form order (crewCount is a number on the
// server, a string while typed).
export const DAGBOK_FIELDS = [
  "weather",
  "temperature",
  "crewCount",
  "personnel",
  "workPerformed",
  "deviations",
  "hinder",
  "materials",
  "notes",
];

// The fields /dagbok/prefill may suggest — the crew from that day's shifts,
// kept on the day (and its PDF) without a field to fill. Weather is not
// prefilled any more (owner 08.12: «причём тут Väder»).
export const PREFILL_FIELDS = ["crewCount", "personnel"];

const str = (value) =>
  value === null || value === undefined ? "" : String(value);

export const emptyDagbokForm = (date = isoDate(new Date())) => ({
  date,
  ...Object.fromEntries(DAGBOK_FIELDS.map((k) => [k, ""])),
});

// Saved entry → form values (all strings, date YYYY-MM-DD).
export const entryToForm = (entry) => ({
  ...emptyDagbokForm(entry?.date || undefined),
  ...Object.fromEntries(DAGBOK_FIELDS.map((k) => [k, str(entry?.[k])])),
});

const isBlank = (value) => str(value).trim() === "";

// A prefill value worth showing: text that isn't blank, a crew count above 0.
const hasValue = (key, value) =>
  key === "crewCount" ? Number(value) > 0 : !isBlank(value);

// Fill ONLY the empty fields from /dagbok/prefill — never overwrite what the
// user typed. Returns the same object when nothing changes.
export const mergePrefill = (form, prefill) => {
  if (!prefill) return form;
  let next = form;
  for (const key of PREFILL_FIELDS) {
    if (isBlank(form?.[key]) && hasValue(key, prefill[key])) {
      if (next === form) next = { ...form };
      next[key] = str(prefill[key]).trim();
    }
  }
  return next;
};

// The last prefill's values (key → value) that are still untouched are
// cleared, so a new date's prefill can replace them. Typed values stay.
export const clearPrefilled = (form, prefilled) => {
  let next = form;
  for (const [key, value] of Object.entries(prefilled || {})) {
    if (str(form?.[key]) === str(value) && !isBlank(value)) {
      if (next === form) next = { ...form };
      next[key] = "";
    }
  }
  return next;
};

// "2026-12-08" → a local Date at midnight (new Date("2026-12-08") is UTC and
// shows the day before west of Greenwich).
export const ymdToDate = (ymd) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(ymd));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

// "12", " 12 " → 12; "" / junk → null (the server keeps no count).
export const parseCrewCount = (value) => {
  const digits = str(value).replace(/[^\d]/g, "");
  return digits ? parseInt(digits, 10) : null;
};

// Form → POST/PUT body.
export const formToPayload = (form, projectId) => {
  const body = { date: form.date };
  if (projectId) body.projectId = projectId;
  for (const key of DAGBOK_FIELDS) {
    body[key] =
      key === "crewCount" ? parseCrewCount(form[key]) : str(form[key]).trim();
  }
  return body;
};

// Anything typed in a new, unsaved day (the date alone is not content).
export const hasContent = (form) =>
  DAGBOK_FIELDS.some((k) => !isBlank(form?.[k]));

// Unsaved changes compared with the saved entry (or an empty day).
export const isFormDirty = (form, entry) => {
  const base = entry ? entryToForm(entry) : emptyDagbokForm(form?.date);
  return (
    form?.date !== base.date ||
    DAGBOK_FIELDS.some((k) => str(form?.[k]).trim() !== base[k].trim())
  );
};

// "Signerad av NAME, 2026-12-08 14:30" — the name and time part.
export const signedLine = (entry) => {
  if (!entry?.signedAt) return "";
  const when = formatYmdTime(entry.signedAt);
  const name = str(entry.signedByName).trim();
  return [name, when].filter(Boolean).join(", ");
};

// Card line 2: the crew (crewLabel(n) gives "4 pers.").
export const crewLine = (entry, crewLabel) =>
  Number(entry?.crewCount) > 0 ? crewLabel(Number(entry.crewCount)) : "";

// Card line 2 (old): weather · temperature · crew (crewLabel(n) gives "4 pers.").
export const weatherCrewLine = (entry, crewLabel) =>
  [
    str(entry?.weather).trim(),
    str(entry?.temperature).trim(),
    Number(entry?.crewCount) > 0 ? crewLabel(Number(entry.crewCount)) : "",
  ]
    .filter(Boolean)
    .join(" · ");

// Card line 3: the first line of what was done (else deviations, notes).
export const workLine = (entry) => {
  const text = ["workPerformed", "deviations", "hinder", "materials", "notes"]
    .map((k) => str(entry?.[k]).trim())
    .find(Boolean);
  return text ? text.split(/\r?\n/)[0] : "";
};

// Newest day first (server already does; kept for local inserts).
export const daysNewestFirst = (entries) =>
  [...(Array.isArray(entries) ? entries : [])].sort((a, b) =>
    str(b.date).localeCompare(str(a.date)),
  );
