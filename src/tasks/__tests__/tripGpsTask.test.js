import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import { TRIP_GPS_TASK, handleTripGpsUpdate } from "../tripGpsTask";
import { TRIP_GPS_STATE_KEY } from "../../utils/tripGpsState";

jest.mock("expo-task-manager", () => ({ defineTask: jest.fn() }));
jest.mock("expo-location", () => ({
  hasStartedLocationUpdatesAsync: jest.fn(async () => false),
  stopLocationUpdatesAsync: jest.fn(async () => {}),
  reverseGeocodeAsync: jest.fn(async () => []),
}));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("../shiftLocationUpdatesTask", () => ({
  SHIFT_LOCATION_TASK: "byggexp-shift-location",
}));
jest.mock("../../i18n", () => ({ t: (key) => key }));

const REGISTERED = new Map(TaskManager.defineTask.mock.calls);

const fix = (latitude, seconds) => ({
  coords: { latitude, longitude: 13, accuracy: 5 },
  timestamp: Date.parse("2026-11-27T07:00:00.000Z") + seconds * 1000,
});
const readState = async () =>
  JSON.parse(await AsyncStorage.getItem(TRIP_GPS_STATE_KEY));
const startState = (startedAt = "2026-11-27T07:00:00.000Z") =>
  AsyncStorage.setItem(
    TRIP_GPS_STATE_KEY,
    JSON.stringify({ startedAt, totalMeters: 0, last: null }),
  );

describe("tripGpsTask — its own task, totals only", () => {
  const realNow = Date.now;
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    Platform.OS = "ios";
    Date.now = () => Date.parse("2026-11-27T08:00:00.000Z");
  });
  afterAll(() => {
    Date.now = realNow;
  });

  it("registers under its own name, not the geofence's", () => {
    expect(TRIP_GPS_TASK).toBe("byggexp-trip-gps");
    expect(REGISTERED.get(TRIP_GPS_TASK)).toBe(handleTripGpsUpdate);
  });

  it("adds the batch to the running total", async () => {
    await startState();
    await handleTripGpsUpdate({
      data: { locations: [fix(55.6, 0), fix(55.601, 10)] },
    });
    await handleTripGpsUpdate({ data: { locations: [fix(55.602, 20)] } });
    const state = await readState();
    expect(state.totalMeters).toBeCloseTo(222, -1);
    expect(state.first).toEqual({ latitude: 55.6, longitude: 13 });
    expect(state).not.toHaveProperty("locations");
  });

  it("no trip running → nothing stored, its own stream is switched off", async () => {
    Location.hasStartedLocationUpdatesAsync.mockImplementation(
      async (task) => task === TRIP_GPS_TASK,
    );
    await handleTripGpsUpdate({ data: { locations: [fix(55.6, 0)] } });
    expect(await AsyncStorage.getItem(TRIP_GPS_STATE_KEY)).toBeNull();
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(
      TRIP_GPS_TASK,
    );
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalledWith(
      "byggexp-shift-location",
    );
  });

  it("Android: the geofence stream runs → this stream stops at once, never the geofence's", async () => {
    Platform.OS = "android";
    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
    await startState();
    await handleTripGpsUpdate({ data: { locations: [fix(55.6, 0)] } });
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledTimes(1);
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(
      TRIP_GPS_TASK,
    );
    // The batch it already got still counts (the geofence feed takes over).
    expect((await readState()).last).not.toBeNull();
  });

  it("a trip older than 12 h ends itself and is filed under its shift", async () => {
    await AsyncStorage.setItem(
      TRIP_GPS_STATE_KEY,
      JSON.stringify({
        startedAt: "2026-11-26T19:00:00.000Z",
        shiftId: "s1",
        totalMeters: 5000,
        last: null,
      }),
    );
    await handleTripGpsUpdate({ data: { locations: [fix(55.6, 0)] } });
    expect(await AsyncStorage.getItem(TRIP_GPS_STATE_KEY)).toBeNull();
    const list = JSON.parse(await AsyncStorage.getItem("tripGpsFinishedList"));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      shiftId: "s1",
      trip: { gpsKm: 5, endedAt: "2026-11-27T07:00:00.000Z" },
    });
  });

  it("an error delivery changes nothing", async () => {
    await handleTripGpsUpdate({ error: new Error("x") });
    expect(await AsyncStorage.getItem(TRIP_GPS_STATE_KEY)).toBeNull();
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalled();
  });
});
