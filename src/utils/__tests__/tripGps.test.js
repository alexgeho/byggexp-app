import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("expo-task-manager", () => ({ defineTask: jest.fn() }));
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3, High: 4 },
  ActivityType: { AutomotiveNavigation: 2 },
  hasStartedLocationUpdatesAsync: jest.fn(async () => false),
  startLocationUpdatesAsync: jest.fn(async () => {}),
  stopLocationUpdatesAsync: jest.fn(async () => {}),
  reverseGeocodeAsync: jest.fn(async () => []),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { accuracy: 8 } })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({
    status: "granted",
  })),
  getForegroundPermissionsAsync: jest.fn(async () => ({
    status: "granted",
    android: { accuracy: "fine" },
  })),
  getBackgroundPermissionsAsync: jest.fn(async () => ({
    status: "undetermined",
    canAskAgain: true,
  })),
  requestBackgroundPermissionsAsync: jest.fn(async () => ({
    status: "denied",
  })),
}));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("../../tasks/shiftLocationUpdatesTask", () => ({
  SHIFT_LOCATION_TASK: "byggexp-shift-location",
}));
jest.mock("../../i18n", () => ({ t: (key) => key }));
jest.mock("../../services/api", () => ({
  __esModule: true,
  default: { post: jest.fn(async () => ({ data: {} })) },
}));

const TRIP = "byggexp-trip-gps";
const SHIFT = "byggexp-shift-location";

// tripGps / tripGpsState read Platform.OS once, at load.
const load = (os) => {
  let modules;
  jest.isolateModules(() => {
    const { Platform } = require("react-native");
    Platform.OS = os;
    modules = {
      Location: require("expo-location"),
      tripGps: require("../tripGps"),
      state: require("../tripGpsState"),
      api: require("../../services/api").default,
    };
  });
  return modules;
};

const fix = (latitude, seconds) => ({
  coords: { latitude, longitude: 13, accuracy: 5 },
  timestamp: Date.now() + seconds * 1000,
});

describe("tripGps — start / stop", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("start: own task and notification, High accuracy, 25 m, indicator on", async () => {
    const { Location, tripGps } = load("android");
    await tripGps.startTripGps({ shiftId: "s1", shiftDate: "2026-11-27" });
    expect(Location.startLocationUpdatesAsync).toHaveBeenCalledTimes(1);
    const [task, options] = Location.startLocationUpdatesAsync.mock.calls[0];
    expect(task).toBe(TRIP);
    expect(options).toMatchObject({
      accuracy: 4,
      distanceInterval: 25,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      activityType: 2,
      foregroundService: {
        notificationTitle: "tripGps.serviceTitle",
        notificationBody: "tripGps.serviceBody",
      },
    });
    expect(await tripGps.getRunningTrip()).toMatchObject({
      shiftId: "s1",
      shiftDate: "2026-11-27",
      totalMeters: 0,
    });
  });

  it("Android with the geofence stream running: the trip starts without a second stream (fed by the geofence task)", async () => {
    const { Location, tripGps, state } = load("android");
    Location.hasStartedLocationUpdatesAsync.mockImplementation(
      async (task) => task === SHIFT,
    );
    await tripGps.startTripGps();
    expect(state.SHIFT_STREAM_FEEDS_TRIPS).toBe(true);
    expect(Location.startLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(await tripGps.getRunningTrip()).not.toBeNull();
  });

  it("only one trip at a time", async () => {
    const { Location, tripGps } = load("ios");
    const first = await tripGps.startTripGps();
    const second = await tripGps.startTripGps();
    expect(second.startedAt).toBe(first.startedAt);
    expect(Location.startLocationUpdatesAsync).toHaveBeenCalledTimes(1);
  });

  it("a failed start leaves no trip behind", async () => {
    const { Location, tripGps } = load("ios");
    Location.startLocationUpdatesAsync.mockRejectedValueOnce(new Error("no"));
    await expect(tripGps.startTripGps()).rejects.toThrow("no");
    expect(await tripGps.getRunningTrip()).toBeNull();
  });

  it("stop: filed under the start shift with km and the two addresses; coordinates forgotten", async () => {
    const { Location, tripGps, state } = load("ios");
    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
    Location.reverseGeocodeAsync
      .mockResolvedValueOnce([
        { street: "Hemvägen", streetNumber: "2", city: "Lund" },
      ])
      .mockResolvedValueOnce([
        { street: "Storgatan", streetNumber: "1", city: "Malmö" },
      ]);
    await tripGps.startTripGps({ shiftId: "s1", shiftDate: "2026-11-27" });
    await state.feedTripFixes([fix(55.6, 1), fix(55.7, 600)]);
    const entry = await tripGps.stopTripGps();
    expect(entry).toMatchObject({
      shiftId: "s1",
      shiftDate: "2026-11-27",
      simulated: false,
      trip: {
        from: "Hemvägen 2, Lund",
        to: "Storgatan 1, Malmö",
        gpsKm: 11.1,
        source: "gps",
      },
    });
    expect(entry.trip.startedAt).toBeTruthy();
    expect(entry.trip.endedAt).toBeTruthy();
    expect(await AsyncStorage.getItem(state.TRIP_GPS_STATE_KEY)).toBeNull();
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(TRIP);
    expect(await tripGps.finishedTripsForShift("s1")).toEqual([entry]);
    expect(await tripGps.finishedTripsForShift("s2")).toEqual([]);
    expect(JSON.stringify(entry)).not.toMatch(/latitude/);
  });

  it("a trip started before the shift (home screen) belongs to that day's shift", async () => {
    const { tripGps, state } = load("ios");
    await tripGps.startTripGps({ shiftId: null, shiftDate: "2026-12-03" });
    await state.feedTripFixes([fix(55.6, 1), fix(55.7, 600)]);
    const entry = await tripGps.stopTripGps();
    expect(entry).toMatchObject({ shiftId: null, shiftDate: "2026-12-03" });
    expect(await tripGps.finishedTripsForShift("s9", "2026-12-03")).toEqual([
      entry,
    ]);
    expect(await tripGps.finishedTripsForShift("s9", "2026-12-04")).toEqual([]);
    expect(await tripGps.finishedTripsForShift("s9")).toEqual([]);
  });

  it("a simulated (mock) location ends as a manual trip without km", async () => {
    const { tripGps, state } = load("ios");
    await tripGps.startTripGps({ shiftId: "s1" });
    await state.feedTripFixes([
      fix(55.6, 1),
      { ...fix(55.7, 600), mocked: true },
    ]);
    const entry = await tripGps.stopTripGps();
    expect(entry.simulated).toBe(true);
    expect(entry.trip).toMatchObject({ source: "manual", gpsKm: null });
  });

  it("geocoding fails → empty Från/Till, the km still count", async () => {
    const { Location, tripGps, state } = load("ios");
    Location.reverseGeocodeAsync.mockRejectedValue(new Error("offline"));
    await tripGps.startTripGps();
    await state.feedTripFixes([fix(55.6, 1), fix(55.61, 60)]);
    expect((await tripGps.stopTripGps()).trip).toMatchObject({
      from: "",
      to: "",
      gpsKm: 1.1,
    });
  });

  it("ended trips are cleared only by id", async () => {
    const { tripGps } = load("ios");
    await tripGps.startTripGps({ shiftId: "s1" });
    const a = await tripGps.stopTripGps();
    await tripGps.startTripGps({ shiftId: "s1" });
    const b = await tripGps.stopTripGps();
    await tripGps.clearFinishedTrips([a.id]);
    expect(await tripGps.finishedTripsForShift("s1")).toEqual([b]);
  });

  it("permission: foreground is enough; iOS asks for background but goes on without it", async () => {
    const { Location, tripGps } = load("ios");
    expect(await tripGps.requestTripPermission()).toBe("granted");
    expect(Location.requestBackgroundPermissionsAsync).toHaveBeenCalled();
    Location.requestForegroundPermissionsAsync.mockResolvedValueOnce({
      status: "denied",
    });
    expect(await tripGps.requestTripPermission()).toBe("denied");
  });

  it("precise location off → imprecise (Android coarse, iOS km-wide fix)", async () => {
    const ios = load("ios");
    ios.Location.getCurrentPositionAsync.mockResolvedValueOnce({
      coords: { accuracy: 3000 },
    });
    expect(await ios.tripGps.requestTripPermission()).toBe("imprecise");

    const android = load("android");
    jest.clearAllMocks();
    expect(await android.tripGps.requestTripPermission()).toBe("granted");
    expect(
      android.Location.requestBackgroundPermissionsAsync,
    ).not.toHaveBeenCalled();
    android.Location.getForegroundPermissionsAsync.mockResolvedValueOnce({
      status: "granted",
      android: { accuracy: "coarse" },
    });
    expect(await android.tripGps.requestTripPermission()).toBe("imprecise");
  });
});

describe("tripGpsState — Android hand-over hooks and logout", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("before the geofence stream starts: a trip's own stream stops; no trip → nothing touched", async () => {
    const { Location, tripGps, state } = load("android");
    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
    await state.beforeShiftStreamStart();
    expect(Location.hasStartedLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalled();

    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(false);
    await tripGps.startTripGps();
    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
    await state.beforeShiftStreamStart();
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(TRIP);
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalledWith(SHIFT);
  });

  it("after the geofence stream stopped: a running trip gets its own stream back", async () => {
    const { Location, tripGps, state } = load("android");
    await tripGps.startTripGps();
    Location.startLocationUpdatesAsync.mockClear();
    await state.afterShiftStreamStop();
    expect(Location.startLocationUpdatesAsync).toHaveBeenCalledWith(
      TRIP,
      expect.any(Object),
    );
  });

  it("hooks do nothing on iOS", async () => {
    const { Location, tripGps, state } = load("ios");
    await tripGps.startTripGps();
    jest.clearAllMocks();
    await state.beforeShiftStreamStart();
    await state.afterShiftStreamStop();
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(Location.startLocationUpdatesAsync).not.toHaveBeenCalled();
  });

  it("logout stops the trip and forgets ended trips", async () => {
    const { Location, tripGps, state } = load("ios");
    await tripGps.startTripGps({ shiftId: "s1" });
    await tripGps.stopTripGps();
    await tripGps.startTripGps({ shiftId: "s1" });
    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
    await state.clearTripsOnLogout();
    expect(await tripGps.getRunningTrip()).toBeNull();
    expect(await tripGps.finishedTripsForShift("s1")).toEqual([]);
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(TRIP);
  });
});

describe("tripGps — route control (owner 05.12)", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  // Road straight north along longitude 13; 0.05° east ≈ 3 km off.
  const project = {
    _id: "p1",
    orderType: "trip",
    tripRoute: {
      corridorKm: 2,
      points: [
        [55.6, 13],
        [55.8, 13],
      ],
    },
  };
  const off = (latitude, seconds) => ({
    coords: { latitude, longitude: 13.05, accuracy: 5 },
    timestamp: Date.now() + seconds * 1000,
  });

  it("leaving the corridor is sent to the server and kept on the trip", async () => {
    const { tripGps, state, api } = load("ios");
    await tripGps.startTripGps({
      shiftId: "s1",
      shiftDate: "2026-12-05",
      project,
    });
    await state.feedTripFixes([fix(55.6, 1), fix(55.62, 60)]);
    await state.feedTripFixes([
      off(55.63, 120),
      off(55.64, 180),
      off(55.66, 300),
    ]);
    for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
    const running = await state.readTripState();
    expect(running.route.outside).toBe(true);
    expect(api.post).toHaveBeenCalledWith(
      "/shifts/trip-route-event",
      expect.objectContaining({ projectId: "p1", type: "left" }),
    );
    const entry = await tripGps.stopTripGps();
    expect(entry.trip.deviation.km).toBeGreaterThan(0);
    expect(entry.trip.deviation.points.length).toBeGreaterThan(0);
  });

  it("a trip order without a route is measured as before", async () => {
    const { tripGps, state } = load("ios");
    await tripGps.startTripGps({
      shiftId: "s1",
      shiftDate: "2026-12-05",
      project: { _id: "p2", orderType: "trip" },
    });
    await state.feedTripFixes([fix(55.6, 1), off(55.7, 600)]);
    const entry = await tripGps.stopTripGps();
    expect(entry.trip.deviation).toBeUndefined();
    expect(JSON.stringify(entry)).not.toMatch(/latitude/);
  });
});
