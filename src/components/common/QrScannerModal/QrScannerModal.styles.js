import { StyleSheet } from "react-native";
import { radius, size } from "../../../theme/tokens";

import { onDark } from "../../../theme/colorUtils";

// The QR scanner (QrScannerModal). The scanning view lies on the camera feed
// and is white-on-black whatever the theme is; the permission view is an
// ordinary page, so it takes the theme — it used to be a fixed light screen
// with navy text in the middle of a dark app.
export const createStyles = (c) =>
  StyleSheet.create({
    fill: { flex: 1, backgroundColor: "#000" },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 24,
      backgroundColor: onDark(c, c.background, "transparent"),
    },
    centerScreen: {
      flex: 1,
      backgroundColor: onDark(c, c.background, "#f2f1f6"),
      paddingTop: 48,
    },
    overlay: { ...StyleSheet.absoluteFillObject, paddingTop: 48 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingBottom: 12,
    },
    title: {
      flex: 1,
      textAlign: "center",
      color: onDark(c, c.textPrimary, "#052D50"),
      fontSize: 17,
      fontWeight: "600",
    },
    frameWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
    frame: {
      width: 240,
      height: 240,
      borderRadius: 24,
      borderWidth: 3,
      borderColor: "rgba(255,255,255,0.9)",
    },
    hint: {
      color: "#fff",
      fontSize: 15,
      fontWeight: "600",
      marginTop: 20,
      textAlign: "center",
      paddingHorizontal: 24,
    },
    error: {
      color: "#FFB4B4",
      fontSize: 14,
      marginTop: 10,
      textAlign: "center",
      paddingHorizontal: 24,
    },
    permTitle: {
      fontSize: 20,
      fontWeight: "700",
      color: onDark(c, c.textPrimary, "#052D50"),
      marginBottom: 8,
    },
    permText: {
      color: onDark(c, c.textSecondary, "#5F7588"),
      textAlign: "center",
      marginBottom: 20,
    },
    permBtn: {
      backgroundColor: "#0785F4",
      paddingHorizontal: 24,
      height: size.control,
      borderRadius: radius.control,
      alignItems: "center",
      justifyContent: "center",
    },
    permBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  });
