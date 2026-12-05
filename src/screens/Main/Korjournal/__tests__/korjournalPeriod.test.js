import { korjournalPeriod } from "../korjournalPeriod";

// Hoisted above the import by babel-jest.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const thu = new Date(2026, 11, 3); // Thursday 2026-12-03

test("month: first to last day", () => {
  expect(korjournalPeriod("month", {}, thu)).toEqual({
    from: "2026-12-01",
    to: "2026-12-31",
  });
});

test("week: Monday to Sunday", () => {
  expect(korjournalPeriod("week", {}, thu)).toEqual({
    from: "2026-11-30",
    to: "2026-12-06",
  });
  expect(korjournalPeriod("week", {}, new Date(2026, 11, 6)).from).toBe(
    "2026-11-30",
  );
});

test("custom: the picked days, in order; none picked yet = this month", () => {
  expect(
    korjournalPeriod("custom", { from: "2026-12-20", to: "2026-11-02" }, thu),
  ).toEqual({ from: "2026-11-02", to: "2026-12-20" });
  expect(korjournalPeriod("custom", {}, thu).from).toBe("2026-12-01");
});
