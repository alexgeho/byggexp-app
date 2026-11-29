import {
  MAX_TRIPS,
  dayHasTrips,
  editTrip,
  gpsKmDiffers,
  isEmptyTrip,
  isGpsTrip,
  kmPatch,
  newGpsTrip,
  newTrip,
  sumTripsKm,
  tripKm,
  tripsForSave,
  tripsToForm,
} from "../trips";
import { formatDecimal, parseDecimal, round1 } from "../parseDecimal";

describe("parseDecimal — the one number reader", () => {
  it("reads comma and dot, blank is null", () => {
    expect(parseDecimal("12,5")).toBe(12.5);
    expect(parseDecimal("12.5 km")).toBe(12.5);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal(undefined)).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
    expect(parseDecimal(7)).toBe(7);
  });

  it("rounds to 0.1 and shows a comma", () => {
    expect(round1(12.34)).toBe(12.3);
    expect(formatDecimal(11.5)).toBe("11,5");
    expect(formatDecimal(12)).toBe("12");
  });
});

describe("trips (Körjournal)", () => {
  it("one rule: typed km wins, odometer only when km is empty", () => {
    expect(tripKm({ km: "14", odometerStart: "100", odometerEnd: "200" })).toBe(
      14,
    );
    expect(tripKm({ km: "", odometerStart: "1000", odometerEnd: "1023" })).toBe(
      23,
    );
    expect(tripKm({ km: "", odometerStart: "1000", odometerEnd: "990" })).toBe(
      0,
    );
    expect(tripKm({ odometerStart: "1000" })).toBe(0);
  });

  it("editTrip fills km from the odometer only while km is empty or came from it", () => {
    let trip = newTrip();
    trip = editTrip(trip, "odometerStart", "100");
    trip = editTrip(trip, "odometerEnd", "142");
    expect(trip.km).toBe("42");
    // The odometer is corrected → km follows (it was the odometer's).
    trip = editTrip(trip, "odometerEnd", "150");
    expect(trip.km).toBe("50");
    // Typed by hand → the odometer no longer touches it.
    trip = editTrip(trip, "km", "45");
    trip = editTrip(trip, "odometerEnd", "160");
    expect(trip.km).toBe("45");
    expect(tripKm(trip)).toBe(45);
  });

  it("odometer readings are whole numbers", () => {
    const trip = editTrip(newTrip(), "odometerStart", "12,5a");
    expect(trip.odometerStart).toBe("125");
    expect(
      tripsForSave([{ km: "3", odometerStart: "100", odometerEnd: "103" }])[0],
    ).toMatchObject({ odometerStart: 100, odometerEnd: 103 });
  });

  it("sums the day's trips rounded to 0.1", () => {
    expect(
      sumTripsKm([
        { km: "12,34" },
        { km: "0.03" },
        { odometerStart: "100", odometerEnd: "110" },
      ]),
    ).toBe(22.4);
    expect(sumTripsKm([])).toBe(0);
    expect(sumTripsKm(null)).toBe(0);
  });

  it("a trip without km and without odometer is not saved", () => {
    const filled = newTrip({ address: "Storgatan 1", projectName: "Villa Ek" });
    expect(isEmptyTrip(filled)).toBe(true);
    expect(tripsForSave([filled])).toEqual([]);
    expect(
      tripsForSave([
        { ...filled, km: "8" },
        {
          from: " Kontoret ",
          to: "Bauhaus",
          purpose: "Material",
          km: "",
          odometerStart: "5000",
          odometerEnd: "5012",
        },
      ]),
    ).toEqual([
      { from: "", to: "Storgatan 1", purpose: "Villa Ek", km: 8 },
      {
        from: "Kontoret",
        to: "Bauhaus",
        purpose: "Material",
        km: 12,
        odometerStart: 5000,
        odometerEnd: 5012,
      },
    ]);
  });

  it("km are sent as numbers (comma → dot)", () => {
    expect(tripsForSave([{ km: "7,5" }])[0].km).toBe(7.5);
  });

  it("caps at 20 trips", () => {
    const many = Array.from({ length: 25 }, () => ({ km: "1" }));
    expect(tripsForSave(many)).toHaveLength(MAX_TRIPS);
  });

  it("the first new trip can start with the day's km", () => {
    expect(newTrip({ km: 12.5 }).km).toBe("12,5");
    expect(newTrip({ km: 0 }).km).toBe("");
  });

  it("API trips → form rows; repeat leaves the odometer out", () => {
    const api = [
      { from: "A", to: "B", purpose: "C", km: 4.5, odometerStart: 10 },
      { from: "B", to: "A", purpose: "C", km: 0 },
    ];
    const rows = tripsToForm(api);
    expect(rows[0]).toMatchObject({
      from: "A",
      to: "B",
      purpose: "C",
      km: "4,5",
      odometerStart: "10",
      odometerEnd: "",
    });
    expect(rows[1].km).toBe("");
    expect(rows[0].key).not.toBe(rows[1].key);
    expect(tripsToForm(api, { withOdometer: false })[0].odometerStart).toBe("");
    expect(tripsToForm(undefined)).toEqual([]);
  });

  it("day card: travelKm only when changed, rounded to 0.1", () => {
    expect(kmPatch(12, 12)).toEqual({});
    expect(kmPatch(12.04, 12)).toEqual({});
    expect(kmPatch(12.5, 12)).toEqual({ travelKm: 12.5 });
    expect(kmPatch(0, 0)).toEqual({});
  });

  it("knows a day with trips", () => {
    expect(dayHasTrips({ shifts: [{ trips: [{ km: 3 }] }] })).toBe(true);
    expect(dayHasTrips({ shifts: [{ trips: [] }, {}] })).toBe(false);
    expect(dayHasTrips(undefined)).toBe(false);
  });
});

describe("GPS trips", () => {
  const GPS = {
    from: "A",
    to: "B",
    purpose: "C",
    km: 12.3,
    source: "gps",
    gpsKm: 12.3,
    startedAt: "2026-11-27T07:00:00.000Z",
    endedAt: "2026-11-27T07:25:00.000Z",
  };

  it("a GPS trip needs source gps and a measured distance", () => {
    expect(isGpsTrip(GPS)).toBe(true);
    expect(isGpsTrip({ ...GPS, gpsKm: null })).toBe(false);
    expect(isGpsTrip({ ...GPS, source: "manual" })).toBe(false);
    expect(isGpsTrip({ km: 3 })).toBe(false);
  });

  it("form → save keeps source, gpsKm and the times; manual trips stay as before", () => {
    const [row] = tripsToForm([GPS]);
    expect(row).toMatchObject({ source: "gps", gpsKm: 12.3, km: "12,3" });
    expect(tripsForSave([{ ...row, km: "14" }])).toEqual([{ ...GPS, km: 14 }]);
    const [manual] = tripsToForm([{ from: "A", to: "B", purpose: "C", km: 4 }]);
    expect(manual).toMatchObject({ source: "manual", gpsKm: null });
    expect(tripsForSave([manual])).toEqual([
      { from: "A", to: "B", purpose: "C", km: 4 },
    ]);
  });

  it("a copy is never a measurement", () => {
    const [copy] = tripsToForm([GPS], { withOdometer: false, asCopy: true });
    expect(copy).toMatchObject({
      source: "manual",
      gpsKm: null,
      startedAt: null,
    });
    expect(tripsForSave([copy])).toEqual([
      { from: "A", to: "B", purpose: "C", km: 12.3 },
    ]);
  });

  it("new GPS row: km from the phone, Ärende empty; hint only when km was changed", () => {
    const row = newGpsTrip({ from: "Hem", to: "Bygget", gpsKm: 12.34 });
    expect(row).toMatchObject({
      from: "Hem",
      to: "Bygget",
      purpose: "",
      km: "12,3",
      source: "gps",
      gpsKm: 12.3,
    });
    expect(gpsKmDiffers(row)).toBe(false);
    expect(gpsKmDiffers(editTrip(row, "km", "15"))).toBe(true);
    expect(gpsKmDiffers(newTrip())).toBe(false);
  });
});
