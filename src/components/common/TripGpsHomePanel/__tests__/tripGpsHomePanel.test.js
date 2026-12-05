import React from "react";
import TestRenderer, { act } from "react-test-renderer";

import { Pressable, Text } from "react-native";

import {
  TripGpsHomeKm,
  isTripProject,
  tripElapsed,
  useHomeTrip,
} from "../TripGpsHomePanel";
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
jest.mock("../../../../services/project.service", () => ({
  projectService: { getById: jest.fn() },
}));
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

// Home as it uses the hook: the km where the timer is, one round button.
function Harness({ shift, onEnded, project = null }) {
  const trip = useHomeTrip(shift, { onEnded, project });
  return (
    <>
      {trip.available ? (
        <>
          <TripGpsHomeKm running={trip.running} />
          <Pressable
            testID={trip.running ? "trip-home-end" : "trip-home-start"}
            onPress={trip.toggle}
          />
        </>
      ) : null}
      <Text testID="trip-state">{trip.running ? "running" : "idle"}</Text>
    </>
  );
}

describe("Körjournal on home («Resa» order)", () => {
  it("shows the trip's time as 00:00:00", () => {
    const startedAt = "2026-12-03T10:00:00.000Z";
    const at = (iso) => Date.parse(iso);
    expect(tripElapsed(null)).toBe("00:00:00");
    expect(tripElapsed({ startedAt }, at("2026-12-03T10:00:59.900Z"))).toBe(
      "00:00:59",
    );
    expect(tripElapsed({ startedAt }, at("2026-12-03T11:05:07.000Z"))).toBe(
      "01:05:07",
    );
  });

  it("an order of type trip is a Resa order", () => {
    expect(isTripProject({ orderType: "trip" })).toBe(true);
    expect(isTripProject({ orderType: "project" })).toBe(false);
    expect(isTripProject(null)).toBe(false);
  });

  beforeEach(() => jest.clearAllMocks());

  it("is not offered while the server isn't known to keep GPS trips", async () => {
    const screen = render(<Harness shift={null} />);
    await flush();
    expect(screen.queryByTestId("trip-home-km")).toBeNull();
  });

  it("starts a trip before the shift, filed under today", async () => {
    tripGps.startTripGps.mockResolvedValue({ totalMeters: 0 });
    const screen = render(<Harness shift={{ tripsGps: true }} />);
    await flush();
    expect(screen.getByText("0 km")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("trip-home-start"));
    await flush();
    expect(tripGps.startTripGps).toHaveBeenCalledWith({
      shiftId: null,
      shiftDate: "2026-12-03",
      project: null,
    });
    expect(screen.getByTestId("trip-home-end")).toBeTruthy();
    expect(screen.getByText("running")).toBeTruthy();
  });

  it("starts on the open shift", async () => {
    tripGps.startTripGps.mockResolvedValue({ totalMeters: 0 });
    const screen = render(
      <Harness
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
      project: null,
    });
  });

  it("a running trip shows its km (even unsupported) and ends", async () => {
    tripGps.getRunningTrip.mockResolvedValue({ totalMeters: 3400 });
    const entry = { id: "e1", shiftId: null, trip: { gpsKm: 3.4 } };
    tripGps.stopTripGps.mockResolvedValue(entry);
    const onEnded = jest.fn();
    const screen = render(<Harness shift={null} onEnded={onEnded} />);
    await flush();
    expect(screen.getByText("3,4 km")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("trip-home-end"));
    await flush();
    expect(onEnded).toHaveBeenCalledWith(entry);
    expect(screen.getByText("idle")).toBeTruthy();
    expect(screen.queryByTestId("trip-home-km")).toBeNull();
  });

  it("off the planned route: one line says the boss is told (owner 05.12)", async () => {
    tripGps.getRunningTrip.mockResolvedValue({
      totalMeters: 3400,
      route: { outside: true },
    });
    const screen = render(<Harness shift={null} />);
    await flush();
    expect(screen.getByTestId("trip-home-off-route")).toBeTruthy();
    expect(screen.getByText("tripGps.offRoute")).toBeTruthy();
  });

  it("a trip order is read fresh when the trip starts", async () => {
    const projectService =
      require("../../../../services/project.service").projectService;
    const fresh = { _id: "p1", orderType: "trip", tripRoute: { points: [] } };
    projectService.getById.mockResolvedValue(fresh);
    tripGps.getRunningTrip.mockResolvedValue(null);
    tripGps.startTripGps.mockResolvedValue({ totalMeters: 0 });
    const screen = render(
      <Harness
        shift={{ tripsGps: true }}
        project={{ _id: "p1", orderType: "trip" }}
      />,
    );
    await flush();
    await fireEvent.press(screen.getByTestId("trip-home-start"));
    await flush();
    expect(projectService.getById).toHaveBeenCalledWith("p1");
    expect(tripGps.startTripGps).toHaveBeenCalledWith(
      expect.objectContaining({ project: fresh }),
    );
  });
});
