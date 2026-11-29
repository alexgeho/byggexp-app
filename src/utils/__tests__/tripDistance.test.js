import {
  MAX_ACCURACY_M,
  addFix,
  addFixes,
  addressLabel,
  distanceMeters,
  metersToKm,
} from "../tripDistance";

// ~111 m per 0.001° of latitude.
const fix = (latitude, seconds, accuracy = 5, longitude = 13) => ({
  coords: { latitude, longitude, accuracy },
  timestamp: seconds * 1000,
});
const START = { totalMeters: 0, last: null, first: null };

describe("tripDistance — km counted by the phone", () => {
  it("haversine: 0.01° of latitude is about 1.11 km", () => {
    expect(
      distanceMeters(
        { latitude: 55.6, longitude: 13 },
        { latitude: 55.61, longitude: 13 },
      ),
    ).toBeCloseTo(1112, -1);
  });

  it("first fix is the start point; moves add up", () => {
    const state = addFixes(START, [
      fix(55.6, 0),
      fix(55.601, 10),
      fix(55.602, 20),
    ]);
    expect(state.first).toEqual({ latitude: 55.6, longitude: 13 });
    expect(state.totalMeters).toBeCloseTo(222, -1);
    expect(state.last.latitude).toBe(55.602);
  });

  it("only the last fix and the start are kept — never the route", () => {
    const state = addFixes(
      START,
      Array.from({ length: 50 }, (_, at) => fix(55.6 + at * 0.001, at * 10)),
    );
    expect(Object.keys(state).sort()).toEqual(["first", "last", "totalMeters"]);
    expect(JSON.stringify(state).length).toBeLessThan(300);
  });

  it("drops fixes worse than 50 m or without accuracy", () => {
    const state = addFixes(START, [
      fix(55.6, 0),
      fix(55.61, 60, MAX_ACCURACY_M + 1),
      { coords: { latitude: 55.62, longitude: 13 }, timestamp: 120000 },
    ]);
    expect(state.totalMeters).toBe(0);
    expect(state.last.latitude).toBe(55.6);
  });

  it("drops jumps faster than 200 km/h", () => {
    // 1.1 km in 10 s ≈ 400 km/h.
    const state = addFixes(START, [fix(55.6, 0), fix(55.61, 10)]);
    expect(state.totalMeters).toBe(0);
    // The same 1.1 km in 60 s (≈ 67 km/h) counts.
    expect(addFix(state, fix(55.61, 60)).totalMeters).toBeCloseTo(1112, -1);
  });

  it("ignores jitter smaller than the accuracy, but slow creeping adds up", () => {
    let state = addFixes(START, [fix(55.6, 0, 20), fix(55.6001, 10, 20)]);
    expect(state.totalMeters).toBe(0);
    state = addFix(state, fix(55.6003, 20, 20));
    expect(state.totalMeters).toBeCloseTo(33, -1);
  });

  it("sorts a batch by time and ignores fixes older than the last one", () => {
    const state = addFixes(START, [fix(55.601, 10), fix(55.6, 0)]);
    expect(state.first.latitude).toBe(55.6);
    expect(state.totalMeters).toBeCloseTo(111, -1);
    expect(addFix(state, fix(55.7, 5))).toBe(state);
  });

  it("returns the same state when nothing was accepted", () => {
    const state = addFixes(START, [fix(55.6, 0)]);
    expect(addFixes(state, [fix(55.6, 5, 80)])).toBe(state);
  });

  it("km to 0.1, capped at 2 000", () => {
    expect(metersToKm(12345)).toBe(12.3);
    expect(metersToKm(0)).toBe(0);
    expect(metersToKm(5e6)).toBe(2000);
  });

  it("address: «street number, city», empty when unknown", () => {
    expect(
      addressLabel({ street: "Storgatan", streetNumber: "1", city: "Malmö" }),
    ).toBe("Storgatan 1, Malmö");
    expect(addressLabel({ name: "Malmö", city: "Malmö" })).toBe("Malmö");
    expect(addressLabel({ street: "Storgatan" })).toBe("Storgatan");
    expect(addressLabel(null)).toBe("");
  });

  it("drops fixes from before the trip started (a cached fix)", () => {
    const state = addFixes(
      { ...START, startedAt: new Date(60000).toISOString() },
      [fix(55.5, 0), fix(55.6, 70)],
    );
    expect(state.first.latitude).toBe(55.6);
  });

  it("simulated (mock) fixes are counted, never used", () => {
    const state = addFixes(START, [
      fix(55.6, 0),
      { ...fix(55.61, 60), mocked: true },
      {
        ...fix(55.62, 120),
        coords: { ...fix(55.62, 120).coords, mocked: true },
      },
    ]);
    expect(state.mockedCount).toBe(2);
    expect(state.totalMeters).toBe(0);
  });

  it("one accepted outlier can't block the real fixes: 3 agreeing fixes re-anchor without the jump", () => {
    // The start point was wrong by ~11 km; the real track is near 55.7.
    let state = addFixes(START, [fix(55.6, 0)]);
    state = addFixes(state, [fix(55.7, 10), fix(55.7005, 20)]);
    expect(state.totalMeters).toBe(0);
    expect(state.last.latitude).toBe(55.6);
    state = addFix(state, fix(55.701, 30));
    expect(state.last.latitude).toBe(55.701);
    expect(state.totalMeters).toBe(0);
    expect(state.pending).toBeUndefined();
    // From there on it counts again.
    state = addFix(state, fix(55.702, 40));
    expect(state.totalMeters).toBeCloseTo(111, -1);
  });

  it("scattered outliers that don't agree never re-anchor", () => {
    let state = addFixes(START, [fix(55.6, 0)]);
    state = addFixes(state, [fix(55.7, 10), fix(55.5, 20), fix(55.8, 30)]);
    expect(state.last.latitude).toBe(55.6);
  });
});
