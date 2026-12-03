import { StyleSheet } from "react-native";

// Where the timer stands on a «Resa» order: the km, large, no label. Before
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
  kmIdle: {
    opacity: 0.5,
  },
});
