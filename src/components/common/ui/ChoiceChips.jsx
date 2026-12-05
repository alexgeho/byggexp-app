import React from "react";
import { PillRow } from "./Pills";

// Single-choice pill row inside a form row (client type, payment terms,
// currency…) — the same Pill as every other pill row (ui/Pills), bled to the
// card's edges. tone="soft": a quiet choice (not the screen's main action) —
// selected = grey fill, black text. One line that scrolls sideways, never
// wrapping (owner 04.12).
export const ChoiceChips = ({ values, value, onChange, format, tone }) => (
  <PillRow
    bleed
    soft={tone === "soft"}
    value={value}
    onChange={onChange}
    options={values.map((v) => ({ value: v, label: format ? format(v) : v }))}
  />
);

export default ChoiceChips;
