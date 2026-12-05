import { formatHours, formatHoursMs, formatMoney } from "../format";

// Normalise whitespace to avoid NBSP vs space mismatches.
const flat = (text) => text.replace(/\s/g, " ");

describe("formatMoney", () => {
  it("renders Swedish money with two decimals and kr", () => {
    expect(flat(formatMoney(40200))).toBe("40 200,00 kr");
  });

  it("drops the öre for lists", () => {
    expect(flat(formatMoney(1234.6, { whole: true }))).toBe("1 235 kr");
  });

  it("keeps a foreign currency code", () => {
    expect(flat(formatMoney(55, { currency: "eur" }))).toBe("55,00 EUR");
  });
});

describe("formatHours", () => {
  it("reads one decimal with a comma and h", () => {
    expect(formatHours(7.5)).toBe("7,5 h");
    expect(formatHours(8)).toBe("8 h");
    expect(formatHours(7.25, { unit: false })).toBe("7,3");
  });

  it("takes milliseconds too", () => {
    expect(formatHoursMs(90 * 60000)).toBe("1,5 h");
    expect(formatHoursMs(0)).toBe("0 h");
  });
});
