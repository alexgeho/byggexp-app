import { StyleSheet } from "react-native";

// Where the timer stands on a «Resa» order: a label and the km, large. Before
// the trip «0 km» is dimmed; nothing moves when it starts.
export const styles = StyleSheet.create({
  panel: {
    alignItems: "center",
    alignSelf: "stretch",
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    opacity: 0.85,
  },
  km: {
    fontSize: 72,
    fontWeight: "700",
    marginTop: 4,
    fontVariant: ["tabular-nums"],
  },
  kmIdle: {
    opacity: 0.5,
  },
});
