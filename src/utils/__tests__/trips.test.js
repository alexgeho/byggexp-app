import {
  MAX_TRIPS,
  isBlankTrip,
  newTrip,
  parseNumber,
  sumTripsKm,
  tripKm,
  tripsForSave,
  tripsToForm,
  withOdometerKm,
} from "../trips";

describe("trips (Körjournal)", () => {
  it("parses comma and dot, blank is 0", () => {
    expect(parseNumber("12,5")).toBe(12.5);
    expect(parseNumber("12.5 km")).toBe(12.5);
    expect(parseNumber("")).toBe(0);
    expect(parseNumber(undefined)).toBe(0);
    expect(parseNumber(7)).toBe(7);
  });

  it("km of a trip: typed km wins, else odometer difference", () => {
    expect(tripKm({ km: "14" })).toBe(14);
    expect(tripKm({ km: "", odometerStart: "1000", odometerEnd: "1023" })).toBe(
      23,
    );
    expect(tripKm({ km: "0", odometerStart: "1000", odometerEnd: "990" })).toBe(
      0,
    );
    expect(tripKm({ odometerStart: "1000" })).toBe(0);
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

  it("drops blank rows and shapes the payload", () => {
    const rows = [
      newTrip({ address: "Storgatan 1", projectName: "Villa Ek" }),
      { from: "", to: "", purpose: "", km: "" },
      {
        from: " Kontoret ",
        to: "Bauhaus",
        purpose: "Material",
        km: "",
        odometerStart: "5000",
        odometerEnd: "5012,5",
      },
    ];
    rows[0].km = "8";
    expect(isBlankTrip(rows[1])).toBe(true);
    expect(tripsForSave(rows)).toEqual([
      { from: "", to: "Storgatan 1", purpose: "Villa Ek", km: 8 },
      {
        from: "Kontoret",
        to: "Bauhaus",
        purpose: "Material",
        km: 12.5,
        odometerStart: 5000,
        odometerEnd: 5012.5,
      },
    ]);
  });

  it("caps at 20 trips", () => {
    const many = Array.from({ length: 25 }, () => ({ km: "1" }));
    expect(tripsForSave(many)).toHaveLength(MAX_TRIPS);
  });

  it("round-trips API trips into form rows with unique keys", () => {
    const rows = tripsToForm([
      { from: "A", to: "B", purpose: "C", km: 4.5, odometerStart: 10 },
      { from: "B", to: "A", purpose: "C", km: 0 },
    ]);
    expect(rows[0]).toMatchObject({
      from: "A",
      to: "B",
      purpose: "C",
      km: "4.5",
      odometerStart: "10",
      odometerEnd: "",
    });
    expect(rows[1].km).toBe("");
    expect(rows[0].key).not.toBe(rows[1].key);
    expect(tripsToForm(undefined)).toEqual([]);
  });

  it("odometer edit fills km only when slut > start", () => {
    expect(
      withOdometerKm({ km: "", odometerStart: "100", odometerEnd: "142" }).km,
    ).toBe("42");
    expect(
      withOdometerKm({ km: "5", odometerStart: "100", odometerEnd: "90" }).km,
    ).toBe("5");
    expect(withOdometerKm({ km: "5", odometerStart: "100" }).km).toBe("5");
  });
});
