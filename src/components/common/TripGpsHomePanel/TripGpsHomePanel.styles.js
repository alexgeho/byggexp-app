import { StyleSheet } from "react-native";

// In place of Play and the camera on «Resa»: a label, the km large, and one
// wide 64pt button in the Play button's colours. The same layout before and
// during the trip, so nothing jumps when it starts.
export const styles = StyleSheet.create({
  panel: {
    alignItems: "center",
    alignSelf: "stretch",
    paddingHorizontal: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    opacity: 0.85,
  },
  km: {
    fontSize: 56,
    fontWeight: "700",
    marginTop: 4,
    marginBottom: 16,
    fontVariant: ["tabular-nums"],
  },
  kmIdle: {
    opacity: 0.5,
  },
  button: {
    alignSelf: "stretch",
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontSize: 18,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.7,
  },
});
