import { StyleSheet } from "react-native";

// Where the timer stands on a «Resa» order: the km, large, and the time small under it; no labels. Before
// the trip «0 km» is dimmed; nothing moves when it starts.
export const styles = StyleSheet.create({
  panel: {
    alignItems: "center",
    alignSelf: "stretch",
  },
  km: {
    fontSize: 72,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  // The trip's time, small under the km (owner 03.12).
  time: {
    fontSize: 22,
    fontWeight: "600",
    opacity: 0.8,
    fontVariant: ["tabular-nums"],
  },
  kmIdle: {
    opacity: 0.5,
  },
  // Off the planned route (owner 05.12): one line under the time, a pill so
  // it reads on the blue home.
  offRoute: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.22)",
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
});
