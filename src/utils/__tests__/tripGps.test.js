import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("expo-task-manager", () => ({ defineTask: jest.fn() }));
jest.mock("expo-location", () => ({
  Accuracy: { Low: 2, High: 4 },
  ActivityType: { AutomotiveNavigation: 2 },
  hasStartedLocationUpdatesAsync: jest.fn(async () => false),
  startLocationUpdatesAsync: jest.fn(async () => {}),
  stopLocationUpdatesAsync: jest.fn(async () => {}),
  reverseGeocodeAsync: jest.fn(async () => []),
  requestForegroundPermissionsAsync: jest.fn(async () => ({
    status: "granted",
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

const TRIP = "byggexp-trip-gps";
const SHIFT = "byggexp-shift-location";

// tripGps reads Platform.OS once, at load.
const load = (os) => {
  let modules;
  jest.isolateModules(() => {
    const { Platform } = require("react-native");
    Platform.OS = os;
    modules = {
      Location: require("expo-location"),
      tripGps: require("../tripGps"),
      task: require("../../tasks/tripGpsTask"),
    };
  });
  return modules;
};

const fix = (latitude, seconds) => ({
  coords: { latitude, longitude: 13, accuracy: 5 },
  timestamp: seconds * 1000,
});

describe("tripGps — start / stop", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("start: own task and notification, High accuracy, 25 m, indicator on", async () => {
    const { Location, tripGps } = load("android");
    await tripGps.startTripGps({ shiftId: "s1" });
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
      totalMeters: 0,
    });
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

  it("stop: km and the two addresses; every coordinate is forgotten", async () => {
    const { Location, tripGps, task } = load("ios");
    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
    Location.reverseGeocodeAsync
      .mockResolvedValueOnce([
        { street: "Hemvägen", streetNumber: "2", city: "Lund" },
      ])
      .mockResolvedValueOnce([
        { street: "Storgatan", streetNumber: "1", city: "Malmö" },
      ]);
    await tripGps.startTripGps();
    await task.handleTripGpsUpdate({
      data: { locations: [fix(55.6, 0), fix(55.7, 600)] },
    });
    const trip = await tripGps.stopTripGps();
    expect(trip).toMatchObject({
      from: "Hemvägen 2, Lund",
      to: "Storgatan 1, Malmö",
      gpsKm: 11.1,
    });
    expect(trip.startedAt).toBeTruthy();
    expect(trip.endedAt).toBeTruthy();
    expect(await AsyncStorage.getItem(task.TRIP_GPS_STATE_KEY)).toBeNull();
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(TRIP);
  });

  it("geocoding fails → empty Från/Till, the km still count", async () => {
    const { Location, tripGps, task } = load("ios");
    Location.reverseGeocodeAsync.mockRejectedValue(new Error("offline"));
    await tripGps.startTripGps();
    await task.handleTripGpsUpdate({
      data: { locations: [fix(55.6, 0), fix(55.61, 60)] },
    });
    expect(await tripGps.stopTripGps()).toMatchObject({
      from: "",
      to: "",
      gpsKm: 1.1,
    });
  });

  it("Android with the shift geofence stream running: the trip stream is parked, never stopped", async () => {
    const { Location, tripGps } = load("android");
    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
    await tripGps.startTripGps();
    await tripGps.stopTripGps();
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalled();
    const [task, options] =
      Location.startLocationUpdatesAsync.mock.calls.at(-1);
    expect(task).toBe(TRIP);
    expect(options).toMatchObject({
      accuracy: 2,
      foregroundService: { notificationTitle: "geofence.serviceTitle" },
    });
  });

  it("Android without the geofence stream: the trip stream is stopped", async () => {
    const { Location, tripGps } = load("android");
    Location.hasStartedLocationUpdatesAsync.mockImplementation(
      async (task) => task === TRIP,
    );
    await tripGps.startTripGps();
    await tripGps.stopTripGps();
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(TRIP);
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalledWith(SHIFT);
  });

  it("permission: foreground is enough; iOS also asks for background but goes on without it", async () => {
    const { Location, tripGps } = load("ios");
    expect(await tripGps.requestTripPermission()).toBe(true);
    expect(Location.requestBackgroundPermissionsAsync).toHaveBeenCalled();

    const android = load("android");
    jest.clearAllMocks();
    expect(await android.tripGps.requestTripPermission()).toBe(true);
    expect(
      android.Location.requestBackgroundPermissionsAsync,
    ).not.toHaveBeenCalled();

    android.Location.requestForegroundPermissionsAsync.mockResolvedValueOnce({
      status: "denied",
    });
    expect(await android.tripGps.requestTripPermission()).toBe(false);
  });

  it("an ended, unsaved trip is kept for its own day only", async () => {
    const { tripGps } = load("ios");
    await tripGps.keepFinishedTrip("s1", { gpsKm: 3 });
    expect(await tripGps.takeFinishedTrip("s2")).toBeNull();
    expect(await tripGps.takeFinishedTrip("s1")).toEqual({ gpsKm: 3 });
    await tripGps.clearFinishedTrip("s2");
    expect(await tripGps.takeFinishedTrip("s1")).toEqual({ gpsKm: 3 });
    await tripGps.clearFinishedTrip("s1");
    expect(await tripGps.takeFinishedTrip("s1")).toBeNull();
  });
});
