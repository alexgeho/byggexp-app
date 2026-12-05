import { StyleSheet } from "react-native";
import { layout } from "../../theme/spacing";

// Extracted from DocumentPreviewScreen.jsx.
export const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    // Clearance for the floating home · share · menu bar.
    paddingBottom: layout.listBottom,
  },
  previewCard: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
  },
  imagePreview: {
    width: "100%",
    height: "100%",
  },
  webview: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(11, 23, 35, 0.16)",
  },
  unsupportedWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  unsupportedTitle: {
    fontSize: 20,
    marginBottom: 8,
  },
  unsupportedText: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  downloadOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(11, 23, 35, 0.28)",
  },
});
