import { StyleSheet } from "react-native";

// Idle: one 48pt pill under Play, «Starta resa (GPS)». Running: in place of
// Play and the camera, «Resa pågår», the km large, and a wide 64pt
// «Avsluta resa» in the Play button's colours.
export const styles = StyleSheet.create({
  bar: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 20,
    gap: 10,
  },
  startText: {
    fontSize: 16,
    fontWeight: "600",
  },
  running: {
    alignItems: "center",
    alignSelf: "stretch",
    paddingHorizontal: 24,
  },
  runningLabel: {
    fontSize: 16,
    fontWeight: "600",
    opacity: 0.85,
  },
  runningKm: {
    fontSize: 56,
    fontWeight: "700",
    marginTop: 4,
    marginBottom: 16,
    fontVariant: ["tabular-nums"],
  },
  endButton: {
    alignSelf: "stretch",
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  endText: {
    fontSize: 18,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.7,
  },
});
