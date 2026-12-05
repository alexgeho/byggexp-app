import AsyncStorage from "@react-native-async-storage/async-storage";

// Whether this server keeps GPS-measured trips (its shifts carry
// `tripsGps: true`). Remembered from any shift the app loads, so the home
// screen can offer «Starta resa (GPS)» before today's shift exists.
const TRIPS_GPS_SUPPORTED_KEY = "tripsGpsSupported";
// …and whether it checks trips against a trip order's planned route
// (`tripsRoute: true`, owner 05.12) — «Till» on Ny resa only then.
const TRIPS_ROUTE_SUPPORTED_KEY = "tripsRouteSupported";

// Never throws, never in the way of the response.
export const rememberTripsGpsSupport = (data) => {
  try {
    // Shifts sit at different depths (list items, history days): look for
    // the flag anywhere in the response.
    const json = data ? JSON.stringify(data) : "";
    if (json.includes('"tripsGps":true')) {
      AsyncStorage.setItem(TRIPS_GPS_SUPPORTED_KEY, "1").catch(() => {});
    }
    if (json.includes('"tripsRoute":true')) {
      AsyncStorage.setItem(TRIPS_ROUTE_SUPPORTED_KEY, "1").catch(() => {});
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

export const isTripsRouteSupported = async () => {
  try {
    return (await AsyncStorage.getItem(TRIPS_ROUTE_SUPPORTED_KEY)) === "1";
  } catch {
    return false;
  }
};
