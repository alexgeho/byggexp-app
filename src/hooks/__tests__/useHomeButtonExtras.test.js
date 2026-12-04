jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("../../services", () => ({ shiftService: {} }));
jest.mock("../../services/assignment.service", () => ({
  assignmentService: {},
}));

const { sumShiftHours } = require("../useHomeButtonExtras");

describe("home button badges (owner 04.12)", () => {
  it("adds today's and this week's shift time, not last week's", () => {
    const today = new Date(2026, 11, 4); // Friday 2026-12-04
    const hour = 3600000;
    const result = sumShiftHours(
      [
        { date: "2026-12-04", totalDurationMs: 2 * hour },
        { date: "2026-12-01", totalDurationMs: 8 * hour },
        { date: "2026-11-30", totalDurationMs: 1 * hour },
        { date: "2026-11-29", totalDurationMs: 5 * hour },
      ],
      today,
    );
    expect(result.todayMs).toBe(2 * hour);
    expect(result.weekMs).toBe(11 * hour);
  });
});
