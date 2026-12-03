import AsyncStorage from "@react-native-async-storage/async-storage";

// Whether this server keeps GPS-measured trips (its shifts carry
// `tripsGps: true`). Remembered from any shift the app loads, so the home
// screen can offer «Starta resa (GPS)» before today's shift exists.
export const TRIPS_GPS_SUPPORTED_KEY = "tripsGpsSupported";

// Never throws, never in the way of the response.
export const rememberTripsGpsSupport = (data) => {
  try {
    // Shifts sit at different depths (list items, history days): look for
    // the flag anywhere in the response.
    if (data && JSON.stringify(data).includes('"tripsGps":true')) {
      AsyncStorage.setItem(TRIPS_GPS_SUPPORTED_KEY, "1").catch(() => {});
    }
  } catch {
    /* ignore */
  }
  return data;
};

export const isTripsGpsSupported = async () => {
  try {
    return (await AsyncStorage.getItem(TRIPS_GPS_SUPPORTED_KEY)) === "1";
  } catch {
    return false;
  }
};
