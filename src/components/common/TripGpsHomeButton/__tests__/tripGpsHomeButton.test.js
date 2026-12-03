import React from "react";
import TestRenderer, { act } from "react-test-renderer";

import { TripGpsHomeButton } from "../TripGpsHomeButton";
import * as tripGps from "../../../../utils/tripGps";

jest.mock("react-native-vector-icons/Feather", () => "Icon");
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key),
  }),
}));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("../../../../utils/dateLocale", () => ({
  isoDate: () => "2026-12-03",
}));
jest.mock("../../../../hooks/useHiddenReportFields", () => () => []);
jest.mock("../../../../utils/tripsGpsSupport", () => ({
  isTripsGpsSupported: jest.fn(() => Promise.resolve(false)),
}));
jest.mock("../../TripGpsIntroSheet/TripGpsIntroSheet", () => ({
  TripGpsIntroSheet: () => null,
}));
jest.mock("../../../../utils/tripGps", () => ({
  TRIP_GPS_SHIFT_STREAM_BUSY: "shift-stream-busy",
  getRunningTrip: jest.fn(() => Promise.resolve(null)),
  readRunningTrip: jest.fn(() => Promise.resolve(null)),
  hasSeenTripIntro: jest.fn(() => Promise.resolve(true)),
  markTripIntroSeen: jest.fn(() => Promise.resolve()),
  requestTripPermission: jest.fn(() => Promise.resolve("granted")),
  runningTripKm: (state) => (state?.totalMeters || 0) / 1000,
  startTripGps: jest.fn(),
  stopTripGps: jest.fn(),
}));

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

// A small stand-in for testing-library: find by testID / text, press.
const mounted = [];
afterEach(() => {
  mounted.splice(0).forEach((renderer) => act(() => renderer.unmount()));
});

const render = (element) => {
  let renderer;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  mounted.push(renderer);
  const byId = (id) =>
    renderer.root.findAll((node) => node.props.testID === id)[0] || null;
  const texts = () =>
    renderer.root
      .findAll(
        (node) => node.type === "Text" || node.type?.displayName === "Text",
      )
      .map((node) => [].concat(node.props.children).join(""));
  return {
    queryByTestId: byId,
    getByTestId: (id) => {
      const node = byId(id);
      if (!node) throw new Error(`no ${id}`);
      return node;
    },
    getByText: (text) => {
      if (!texts().includes(text)) throw new Error(`no text ${text}`);
      return true;
    },
  };
};
const fireEvent = {
  press: (node) =>
    act(async () => {
      await node.props.onPress();
    }),
};

describe("TripGpsHomeButton (körjournal on home)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("is hidden while the server isn't known to keep GPS trips", async () => {
    const screen = render(<TripGpsHomeButton shift={null} />);
    await flush();
    expect(screen.queryByTestId("trip-home-start")).toBeNull();
  });

  it("starts a trip before the shift, filed under today", async () => {
    tripGps.startTripGps.mockResolvedValue({ totalMeters: 0 });
    const onRunningChange = jest.fn();
    const screen = render(
      <TripGpsHomeButton
        shift={{ tripsGps: true }}
        onRunningChange={onRunningChange}
      />,
    );
    await flush();
    await fireEvent.press(screen.getByTestId("trip-home-start"));
    await flush();
    expect(tripGps.startTripGps).toHaveBeenCalledWith({
      shiftId: null,
      shiftDate: "2026-12-03",
    });
    expect(screen.getByTestId("trip-home-running")).toBeTruthy();
    expect(onRunningChange).toHaveBeenLastCalledWith(true);
  });

  it("starts on the open shift", async () => {
    tripGps.startTripGps.mockResolvedValue({ totalMeters: 0 });
    const screen = render(
      <TripGpsHomeButton
        shift={{
          id: "s1",
          status: "active",
          shiftDate: "2026-12-03",
          tripsGps: true,
        }}
      />,
    );
    await flush();
    await fireEvent.press(screen.getByTestId("trip-home-start"));
    await flush();
    expect(tripGps.startTripGps).toHaveBeenCalledWith({
      shiftId: "s1",
      shiftDate: "2026-12-03",
    });
  });

  it("shows the km of a running trip and ends it", async () => {
    tripGps.getRunningTrip.mockResolvedValue({ totalMeters: 3400 });
    const entry = { id: "e1", shiftId: null, trip: { gpsKm: 3.4 } };
    tripGps.stopTripGps.mockResolvedValue(entry);
    const onEnded = jest.fn();
    const onRunningChange = jest.fn();
    const screen = render(
      <TripGpsHomeButton
        shift={null}
        onEnded={onEnded}
        onRunningChange={onRunningChange}
      />,
    );
    await flush();
    expect(screen.getByText("3,4 km")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("trip-home-end"));
    await flush();
    expect(onEnded).toHaveBeenCalledWith(entry);
    expect(onRunningChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByTestId("trip-home-running")).toBeNull();
  });
});
