import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Alert, Text, TextInput, TouchableOpacity } from "react-native";

import { ThemeProvider } from "../../../../theme/ThemeContext";
import DayReportScreen from "../DayReportScreen";
import { companyService, shiftService } from "../../../../services";
import * as tripGps from "../../../../utils/tripGps";

jest.mock("react-native-vector-icons/Feather", () => "Icon");
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "sv" } }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

let mockRouteParams = {};
jest.mock("@react-navigation/native", () => {
  const React = require("react");
  return {
    useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
    useRoute: () => ({ params: mockRouteParams }),
    useFocusEffect: (cb) => React.useEffect(cb, [cb]),
  };
});
// The header's round ✓ reduced to a button labelled with its save label.
jest.mock("../../../../components/common/ScreenHeader/ScreenHeader", () => ({
  ScreenHeader: ({ onSave, saveLabel }) => {
    const { Text, TouchableOpacity } = require("react-native");
    return onSave ? (
      <TouchableOpacity onPress={onSave}>
        <Text>{saveLabel}</Text>
      </TouchableOpacity>
    ) : null;
  },
}));
jest.mock("../../../../components/common/BottomBar/BottomBar", () => ({
  BottomBar: () => null,
}));
jest.mock("../../../../contexts/FeedbackContext", () => ({
  useFeedback: () => ({ showSuccess: jest.fn() }),
}));
jest.mock("../../../../utils/tripGps", () => ({
  getRunningTrip: jest.fn(async () => null),
  readRunningTrip: jest.fn(async () => null),
  hasSeenTripIntro: jest.fn(async () => false),
  markTripIntroSeen: jest.fn(async () => {}),
  requestTripPermission: jest.fn(async () => "granted"),
  TRIP_GPS_SHIFT_STREAM_BUSY: "shift-stream-busy",
  runningTripKm: (state) =>
    Math.round((Number(state?.totalMeters) || 0) / 100) / 10,
  startTripGps: jest.fn(async () => ({
    startedAt: "2026-11-27T07:00:00.000Z",
    shiftId: "s1",
    totalMeters: 0,
  })),
  stopTripGps: jest.fn(async () => ({
    id: "f1",
    shiftId: "s1",
    shiftDate: "2026-11-27",
    simulated: false,
    trip: {
      from: "Hemvägen 2, Lund",
      to: "Storgatan 1, Malmö",
      source: "gps",
      gpsKm: 12.3,
      startedAt: "2026-11-27T07:00:00.000Z",
      endedAt: "2026-11-27T07:25:00.000Z",
    },
  })),
  finishedTripsForShift: jest.fn(async () => []),
  clearFinishedTrips: jest.fn(async () => {}),
}));
jest.mock("../../../../services", () => ({
  shiftService: {
    getLastDayReport: jest.fn(async () => null),
    getAtaOptions: jest.fn(async () => []),
    saveDayReport: jest.fn(async () => ({})),
    uploadPhotos: jest.fn(),
  },
  expenseService: { list: jest.fn(async () => []) },
  projectService: {
    getById: jest.fn(async () => ({ location: "Storgatan 1, Malmö" })),
  },
  companyService: { getMyCompany: jest.fn(async () => ({})) },
}));

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const mountedTrees = [];
const render = async (shift) => {
  mockRouteParams = { shift };
  let tree;
  await act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <DayReportScreen />
      </ThemeProvider>,
    );
  });
  await flush();
  mountedTrees.push(tree);
  return tree;
};

const pressByText = async (tree, text) => {
  const button = tree.root
    .findAllByType(TouchableOpacity)
    .find((node) =>
      node.findAllByType(Text).some((t) => t.props.children === text),
    );
  await act(async () => {
    button.props.onPress();
  });
};

const inputByLabel = (tree, label) =>
  tree.root
    .findAllByType(TextInput)
    .filter((node) => node.props.accessibilityLabel === label);

const SHIFT = {
  _id: "s1",
  projectId: "p1",
  projectNameSnapshot: "Villa Ek",
  shiftDate: "2026-11-27",
  travelKm: 12,
  // The dev backend always returns the array; prod has no such key.
  trips: [],
};

const lastPayload = () =>
  shiftService.saveDayReport.mock.calls.at(-1)?.[1] || null;
const hasText = (tree, text) =>
  tree.root.findAllByType(Text).some((node) => node.props.children === text);
const removeButtons = (tree) =>
  tree.root
    .findAllByType(TouchableOpacity)
    .filter((node) => node.props.accessibilityLabel === "dayReport.removeTrip");

describe("Dagens rapport — Körjournal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    companyService.getMyCompany.mockResolvedValue({});
  });

  it("without trips the km field stays manual; untouched list → no trips key", async () => {
    const tree = await render(SHIFT);
    expect(tree.root.findAllByProps({ testID: "day-report-km-sum" })).toEqual(
      [],
    );
    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(12);
    expect("trips" in lastPayload()).toBe(false);
  });

  it("a backend without trips (no key) → no trip list and no trips sent", async () => {
    const { trips, ...oldShift } = SHIFT;
    expect(trips).toEqual([]);
    const tree = await render(oldShift);
    expect(tree.root.findAllByProps({ testID: "day-report-add-trip" })).toEqual(
      [],
    );
    expect(hasText(tree, "dayReport.km")).toBe(true);
    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(12);
    expect("trips" in lastPayload()).toBe(false);
  });

  it("new trip: project address and name; the first takes the day's km; sum read-only with comma", async () => {
    const tree = await render(SHIFT);
    await pressByText(tree, "＋ dayReport.addTrip");

    expect(inputByLabel(tree, "dayReport.tripTo")[0].props.value).toBe(
      "Storgatan 1, Malmö",
    );
    expect(inputByLabel(tree, "dayReport.tripPurpose")[0].props.value).toBe(
      "Villa Ek",
    );
    const km = inputByLabel(tree, "dayReport.tripKm")[0];
    expect(km.props.value).toBe("12");
    expect(km.props.selectTextOnFocus).toBe(true);
    await act(async () => km.props.onChangeText("7,5"));

    await pressByText(tree, "＋ dayReport.addTrip");
    expect(inputByLabel(tree, "dayReport.tripKm")[1].props.value).toBe("");
    await act(async () =>
      inputByLabel(tree, "dayReport.tripKm")[1].props.onChangeText("4"),
    );

    const sum = tree.root.findByProps({ testID: "day-report-km-sum" });
    expect(sum.props.children).toBe("11,5");

    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(11.5);
    expect(lastPayload().trips).toEqual([
      { from: "", to: "Storgatan 1, Malmö", purpose: "Villa Ek", km: 7.5 },
      { from: "", to: "Storgatan 1, Malmö", purpose: "Villa Ek", km: 4 },
    ]);
  });

  it("a trip without km and odometer is not saved", async () => {
    const tree = await render({ ...SHIFT, travelKm: 0 });
    await pressByText(tree, "＋ dayReport.addTrip");
    await pressByText(tree, "common.save");
    expect(lastPayload().trips).toEqual([]);
  });

  it("trip text fields are single-line with maxLength 200", async () => {
    const tree = await render(SHIFT);
    await pressByText(tree, "＋ dayReport.addTrip");
    ["dayReport.tripFrom", "dayReport.tripTo", "dayReport.tripPurpose"].forEach(
      (label) => {
        const input = inputByLabel(tree, label)[0];
        expect(input.props.maxLength).toBe(200);
        expect(input.props.multiline).toBeFalsy();
      },
    );
  });

  it("odometer: whole numbers (number-pad), fills the trip's km", async () => {
    const tree = await render({ ...SHIFT, travelKm: 0 });
    await pressByText(tree, "＋ dayReport.addTrip");
    await pressByText(tree, "＋ dayReport.odometer");
    const start = inputByLabel(tree, "dayReport.odometerStart")[0];
    expect(start.props.keyboardType).toBe("number-pad");
    await act(async () => start.props.onChangeText("1000"));
    await act(async () =>
      inputByLabel(tree, "dayReport.odometerEnd")[0].props.onChangeText("1023"),
    );
    expect(inputByLabel(tree, "dayReport.tripKm")[0].props.value).toBe("23");
  });

  it("more than 2000 km → warning, nothing sent", async () => {
    const tree = await render(SHIFT);
    await pressByText(tree, "＋ dayReport.addTrip");
    await act(async () =>
      inputByLabel(tree, "dayReport.tripKm")[0].props.onChangeText("2500"),
    );
    await pressByText(tree, "common.save");
    expect(shiftService.saveDayReport).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith(
      "common.error",
      "dayReport.tooManyKm",
    );
  });

  it("a 400 from the server shows the server's text", async () => {
    shiftService.saveDayReport.mockRejectedValueOnce({
      response: { status: 400, data: { message: ["trips.0.km must be ≥ 0"] } },
    });
    const tree = await render(SHIFT);
    await pressByText(tree, "common.save");
    expect(Alert.alert).toHaveBeenCalledWith(
      "common.error",
      "trips.0.km must be ≥ 0",
    );
  });

  it("deleting every trip sends trips: [] and the km the field shows", async () => {
    const tree = await render({
      ...SHIFT,
      trips: [{ from: "A", to: "B", purpose: "C", km: 12 }],
    });
    expect(
      tree.root.findByProps({ testID: "day-report-km-sum" }).props.children,
    ).toBe("12");
    await act(async () => removeButtons(tree)[0].props.onPress());
    expect(tree.root.findAllByProps({ testID: "day-report-km-sum" })).toEqual(
      [],
    );
    const km = tree.root
      .findAllByType(TextInput)
      .find((node) => node.props.value === "12");
    await act(async () => km.props.onChangeText("9,5"));
    await pressByText(tree, "common.save");
    expect(lastPayload()).toMatchObject({ travelKm: 9.5, trips: [] });
  });

  it("saved trips left untouched are not sent again (only travelKm = sum)", async () => {
    const tree = await render({
      ...SHIFT,
      travelKm: 12,
      trips: [{ from: "A", to: "B", purpose: "C", km: 12 }],
    });
    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(12);
    expect("trips" in lastPayload()).toBe(false);
  });

  it("«Kopiera» repeats the last day's trips without the odometer", async () => {
    shiftService.getLastDayReport.mockResolvedValueOnce({
      shiftDate: "2026-11-26",
      travelKm: 30,
      trips: [
        {
          from: "Hem",
          to: "Bygget",
          purpose: "Villa Ek",
          km: 30,
          odometerStart: 100,
          odometerEnd: 130,
        },
      ],
    });
    const tree = await render(SHIFT);
    await pressByText(tree, "dayReport.copyLast");
    expect(inputByLabel(tree, "dayReport.tripFrom")[0].props.value).toBe("Hem");
    expect(inputByLabel(tree, "dayReport.odometerStart")).toEqual([]);
    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(30);
    expect(lastPayload().trips).toEqual([
      { from: "Hem", to: "Bygget", purpose: "Villa Ek", km: 30 },
    ]);
  });

  it("employer hid mileage → no km field, no trips; «Kopiera» leaves km and trips alone", async () => {
    companyService.getMyCompany.mockResolvedValue({
      hiddenReportFields: ["mileage"],
    });
    shiftService.getLastDayReport.mockResolvedValueOnce({
      shiftDate: "2026-11-26",
      travelKm: 30,
      perDiem: "full",
      trips: [{ from: "Hem", to: "Bygget", purpose: "X", km: 30 }],
    });
    const tree = await render(SHIFT);
    await flush();
    expect(tree.root.findAllByProps({ testID: "day-report-add-trip" })).toEqual(
      [],
    );
    expect(hasText(tree, "dayReport.km")).toBe(false);
    await pressByText(tree, "dayReport.copyLast");
    await pressByText(tree, "common.save");
    expect(lastPayload().perDiem).toBe("full");
    expect(lastPayload().travelKm).toBe(12);
    expect("trips" in lastPayload()).toBe(false);
  });
});

describe("Dagens rapport — GPS-resa", () => {
  const GPS_SHIFT = { ...SHIFT, travelKm: 0, tripsGps: true };
  const press = async (tree, testID) => {
    const node = tree.root.findByProps({ testID });
    await act(async () => {
      await node.props.onPress();
    });
    await flush();
  };
  const byTestId = (tree, testID) =>
    tree.root.findAll((node) => node.props.testID === testID);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    companyService.getMyCompany.mockResolvedValue({});
  });

  // The running trip polls its km: unmount so no timer outlives the test.
  afterEach(() => {
    act(() => {
      mountedTrees.splice(0).forEach((tree) => tree.unmount());
    });
  });

  it("no tripsGps flag from the server → no GPS button", async () => {
    const tree = await render(SHIFT);
    expect(byTestId(tree, "trip-gps-start")).toEqual([]);
  });

  it("first use: explanation → permission → running row → ended trip is a GPS trip", async () => {
    const tree = await render(GPS_SHIFT);
    await press(tree, "trip-gps-start");
    expect(tripGps.startTripGps).not.toHaveBeenCalled();
    await press(tree, "trip-gps-intro-continue");
    expect(tripGps.markTripIntroSeen).toHaveBeenCalled();
    expect(tripGps.requestTripPermission).toHaveBeenCalled();
    expect(tripGps.startTripGps).toHaveBeenCalledWith({
      shiftId: "s1",
      shiftDate: "2026-11-27",
    });
    expect(byTestId(tree, "trip-gps-start")).toEqual([]);
    expect(byTestId(tree, "trip-gps-live").length).toBeGreaterThan(0);

    await press(tree, "trip-gps-end");
    expect(inputByLabel(tree, "dayReport.tripFrom")[0].props.value).toBe(
      "Hemvägen 2, Lund",
    );
    // Ärende = the project, as for a trip added by hand (owner 03.12).
    expect(inputByLabel(tree, "dayReport.tripPurpose")[0].props.value).toBe(
      "Villa Ek",
    );
    const km = inputByLabel(tree, "dayReport.tripKm")[0];
    expect(km.props.value).toBe("12,3");
    expect(hasText(tree, "tripGps.tag")).toBe(true);
    expect(byTestId(tree, "trip-gps-hint")).toEqual([]);

    // Km stays editable; a changed value shows what the phone measured.
    await act(async () => km.props.onChangeText("14"));
    expect(byTestId(tree, "trip-gps-hint").length).toBeGreaterThan(0);

    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(14);
    expect(lastPayload().trips).toEqual([
      {
        from: "Hemvägen 2, Lund",
        to: "Storgatan 1, Malmö",
        purpose: "Villa Ek",
        km: 14,
        source: "gps",
        gpsKm: 12.3,
        startedAt: "2026-11-27T07:00:00.000Z",
        endedAt: "2026-11-27T07:25:00.000Z",
      },
    ]);
    expect(tripGps.clearFinishedTrips).toHaveBeenCalledWith(["f1"]);
  });

  it("explanation already seen → straight to permission; denied → no trip", async () => {
    tripGps.hasSeenTripIntro.mockResolvedValueOnce(true);
    tripGps.requestTripPermission.mockResolvedValueOnce("denied");
    const tree = await render(GPS_SHIFT);
    await press(tree, "trip-gps-start");
    expect(tripGps.startTripGps).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith(
      "tripGps.deniedTitle",
      "tripGps.deniedBody",
    );
  });

  it("a trip still running (app was closed) is shown on open", async () => {
    tripGps.getRunningTrip.mockResolvedValueOnce({
      startedAt: "2026-11-27T07:00:00.000Z",
      totalMeters: 5400,
    });
    const tree = await render(GPS_SHIFT);
    expect(byTestId(tree, "trip-gps-end").length).toBeGreaterThan(0);
    expect(byTestId(tree, "trip-gps-start")).toEqual([]);
  });

  it("saved GPS trips keep their fields; «Kopiera» turns them into manual trips", async () => {
    const gpsTrip = {
      from: "A",
      to: "B",
      purpose: "C",
      km: 12.3,
      source: "gps",
      gpsKm: 12.3,
      startedAt: "2026-11-26T07:00:00.000Z",
      endedAt: "2026-11-26T07:25:00.000Z",
    };
    shiftService.getLastDayReport.mockResolvedValueOnce({
      shiftDate: "2026-11-26",
      travelKm: 12.3,
      trips: [gpsTrip],
    });
    const tree = await render({ ...GPS_SHIFT, trips: [gpsTrip] });
    expect(hasText(tree, "tripGps.tag")).toBe(true);
    await pressByText(tree, "dayReport.copyLast");
    expect(hasText(tree, "tripGps.tag")).toBe(false);
    await pressByText(tree, "common.save");
    expect(lastPayload().trips).toEqual([
      { from: "A", to: "B", purpose: "C", km: 12.3 },
    ]);
  });

  it("precise location off → message, no trip", async () => {
    tripGps.hasSeenTripIntro.mockResolvedValueOnce(true);
    tripGps.requestTripPermission.mockResolvedValueOnce("imprecise");
    const tree = await render(GPS_SHIFT);
    await press(tree, "trip-gps-start");
    expect(tripGps.startTripGps).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith(
      "tripGps.preciseTitle",
      "tripGps.preciseBody",
    );
  });

  it("Android geofence stream busy → message, no trip", async () => {
    tripGps.hasSeenTripIntro.mockResolvedValueOnce(true);
    tripGps.startTripGps.mockRejectedValueOnce(
      Object.assign(new Error("busy"), { code: "shift-stream-busy" }),
    );
    const tree = await render(GPS_SHIFT);
    await press(tree, "trip-gps-start");
    expect(Alert.alert).toHaveBeenCalledWith(
      "tripGps.startFailed",
      "tripGps.shiftStreamBusy",
    );
    expect(byTestId(tree, "trip-gps-end")).toEqual([]);
  });

  it("a running trip can be ended even with mileage hidden and no tripsGps; it goes to its own shift", async () => {
    companyService.getMyCompany.mockResolvedValue({
      hiddenReportFields: ["mileage"],
    });
    tripGps.getRunningTrip.mockResolvedValueOnce({
      startedAt: "2026-11-26T07:00:00.000Z",
      shiftId: "s0",
      shiftDate: "2026-11-26",
      totalMeters: 5400,
    });
    tripGps.stopTripGps.mockResolvedValueOnce({
      id: "f0",
      shiftId: "s0",
      shiftDate: "2026-11-26",
      simulated: false,
      trip: { from: "", to: "", source: "gps", gpsKm: 5.4 },
    });
    const tree = await render({ ...SHIFT, trips: undefined });
    await flush();
    expect(hasText(tree, "dayReport.km")).toBe(false);
    expect(byTestId(tree, "trip-gps-end").length).toBeGreaterThan(0);
    expect(
      tree.root.findByProps({ testID: "trip-gps-live" }).props.children,
    ).toBe("tripGps.runningOther");
    await press(tree, "trip-gps-end");
    expect(Alert.alert).toHaveBeenCalledWith("tripGps.savedForOther");
    expect(inputByLabel(tree, "dayReport.tripKm")).toEqual([]);
  });

  it("ended trips waiting for this shift come back; what doesn't fit 20 stays stored with a message", async () => {
    const entry = (id) => ({
      id,
      shiftId: "s1",
      trip: { from: "A", to: "B", source: "gps", gpsKm: 1 },
    });
    tripGps.finishedTripsForShift.mockResolvedValueOnce([
      entry("a"),
      entry("b"),
    ]);
    const nineteen = Array.from({ length: 19 }, () => ({
      from: "X",
      to: "Y",
      purpose: "Z",
      km: 1,
    }));
    const tree = await render({ ...GPS_SHIFT, trips: nineteen });
    expect(inputByLabel(tree, "dayReport.tripKm")).toHaveLength(20);
    expect(byTestId(tree, "trip-gps-waiting").length).toBeGreaterThan(0);
    await pressByText(tree, "common.save");
    expect(tripGps.clearFinishedTrips).toHaveBeenCalledWith(["a"]);
  });

  it("a simulated location → message, the trip comes in as manual without km", async () => {
    tripGps.getRunningTrip.mockResolvedValueOnce({
      startedAt: "2026-11-27T07:00:00.000Z",
      shiftId: "s1",
      totalMeters: 0,
    });
    tripGps.stopTripGps.mockResolvedValueOnce({
      id: "f2",
      shiftId: "s1",
      simulated: true,
      trip: { from: "A", to: "B", source: "manual", gpsKm: null },
    });
    const tree = await render(GPS_SHIFT);
    await press(tree, "trip-gps-end");
    expect(Alert.alert).toHaveBeenCalledWith(
      "tripGps.simulatedTitle",
      "tripGps.simulatedBody",
    );
    expect(inputByLabel(tree, "dayReport.tripKm")[0].props.value).toBe("");
    expect(hasText(tree, "tripGps.tag")).toBe(false);
  });
});
