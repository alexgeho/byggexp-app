// dateLocale reads the active language off the i18n instance; stub it so the
// module resolves and the locale is deterministic under jest.
import { getDateLocale, formatDateOrNull } from "../dateLocale";

jest.mock("../../i18n", () => ({
  __esModule: true,
  default: { language: "en" },
}));

describe("getDateLocale", () => {
  it("returns the active language", () => {
    expect(getDateLocale()).toBe("en");
  });
});

describe("formatDateOrNull", () => {
  it("returns null for missing/unparseable values", () => {
    expect(formatDateOrNull(null)).toBeNull();
    expect(formatDateOrNull("")).toBeNull();
    expect(formatDateOrNull(0)).toBeNull();
    expect(formatDateOrNull("garbage")).toBeNull();
  });

  it("returns null for epoch-ish (<= 1970) dates", () => {
    expect(formatDateOrNull("1970-01-01")).toBeNull();
    expect(formatDateOrNull("1969-06-15")).toBeNull();
  });

  it("returns a localized string for a real date", () => {
    const result = formatDateOrNull("2026-08-19");
    expect(result).toBeTruthy();
    expect(result).toContain("2026");
  });
});
