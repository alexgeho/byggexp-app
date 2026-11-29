import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

import {
  TRIP_GPS_STATE_KEY,
  TRIP_GPS_TASK,
  handleTripGpsUpdate,
} from "../tripGpsTask";

jest.mock("expo-task-manager", () => ({ defineTask: jest.fn() }));
jest.mock("expo-location", () => ({
  hasStartedLocationUpdatesAsync: jest.fn(async () => false),
  stopLocationUpdatesAsync: jest.fn(async () => {}),
}));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("../shiftLocationUpdatesTask", () => ({
  SHIFT_LOCATION_TASK: "byggexp-shift-location",
}));

const REGISTERED = new Map(TaskManager.defineTask.mock.calls);

const fix = (latitude, seconds) => ({
  coords: { latitude, longitude: 13, accuracy: 5 },
  timestamp: seconds * 1000,
});
const readState = async () =>
  JSON.parse(await AsyncStorage.getItem(TRIP_GPS_STATE_KEY));

describe("tripGpsTask — its own task, totals only", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("registers under its own name, not the geofence's", () => {
    expect(TRIP_GPS_TASK).toBe("byggexp-trip-gps");
    expect(REGISTERED.get(TRIP_GPS_TASK)).toBe(handleTripGpsUpdate);
  });

  it("adds the batch to the running total", async () => {
    await AsyncStorage.setItem(
      TRIP_GPS_STATE_KEY,
      JSON.stringify({ startedAt: "x", totalMeters: 0, last: null }),
    );
    await handleTripGpsUpdate({
      data: { locations: [fix(55.6, 0), fix(55.601, 10)] },
    });
    await handleTripGpsUpdate({ data: { locations: [fix(55.602, 20)] } });
    const state = await readState();
    expect(state.totalMeters).toBeCloseTo(222, -1);
    expect(state.first).toEqual({ latitude: 55.6, longitude: 13 });
    expect(state).not.toHaveProperty("locations");
  });

  it("no trip running → nothing stored, the leftover stream is switched off", async () => {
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

  it("an error delivery changes nothing", async () => {
    await handleTripGpsUpdate({ error: new Error("x") });
    expect(await AsyncStorage.getItem(TRIP_GPS_STATE_KEY)).toBeNull();
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalled();
  });
});
