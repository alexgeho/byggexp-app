import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Alert, Linking, Platform } from "react-native";
import { getToken } from "./storage";

export const getDocumentNameFromUrl = (url, fallback = "Document") => {
  if (!url) {
    return fallback;
  }

  try {
    const cleanUrl = url.split("?")[0];
    const parts = cleanUrl.split("/");
    return decodeURIComponent(parts[parts.length - 1] || fallback);
  } catch (_error) {
    return fallback;
  }
};

export const getFileExtension = (fileName = "") => {
  const parts = fileName.split(".");
  return parts.length > 1 ? parts.pop().toLowerCase() : "";
};

export const isPdfDocument = ({ mimeType = "", name = "", url = "" } = {}) => {
  const extension = getFileExtension(name || getDocumentNameFromUrl(url));
  return mimeType.includes("pdf") || extension === "pdf";
};

export const isImageDocument = ({
  mimeType = "",
  name = "",
  url = "",
} = {}) => {
  const extension = getFileExtension(name || getDocumentNameFromUrl(url));
  return (
    mimeType.startsWith("image/") ||
    ["png", "jpg", "jpeg", "webp", "gif", "bmp", "heic"].includes(extension)
  );
};

// Display name for a document that may be a raw URL string or a { name, url }
// object — shared across the document lists. Falls back to "Document <n>".
export const getDocumentName = (document, index = 0) => {
  if (typeof document === "string") {
    const parts = document.split("/");
    return parts[parts.length - 1] || `Document ${index + 1}`;
  }

  return document?.name || `Document ${index + 1}`;
};

// Icon + short label for a document ({ name, mimeType }) — shared across the
// document lists (was duplicated verbatim in several screens). The label is the
// uppercased file extension (or a type word), matching the Figma chips.
export const getDocumentTypeMeta = (document) => {
  const extension = getFileExtension(document?.name || "").toUpperCase();
  const mimeType = document?.mimeType || "";

  if (isImageDocument(document)) {
    return { icon: "image", label: extension || "IMAGE" };
  }

  if (mimeType.includes("pdf") || extension === "PDF") {
    return { icon: "file-text", label: "PDF" };
  }

  if (["DOC", "DOCX", "TXT", "RTF"].includes(extension)) {
    return { icon: "file-text", label: extension || "DOC" };
  }

  if (["XLS", "XLSX", "CSV"].includes(extension)) {
    return { icon: "grid", label: extension || "XLS" };
  }

  return { icon: "file", label: extension || "FILE" };
};

export const buildPdfPreviewUrl = (url) => {
  if (!url) {
    return "";
  }

  if (Platform.OS === "android") {
    return `https://docs.google.com/gview?embedded=1&url=${encodeURIComponent(url)}`;
  }

  return url;
};

const sanitizeFileName = (value) =>
  String(value || "document")
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "document";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// mimeType + iOS UTI for the share sheet, by file extension.
const getShareType = (fileName) => {
  const extension = getFileExtension(fileName);
  if (extension === "xlsx") {
    return {
      mimeType: XLSX_MIME,
      UTI: "org.openxmlformats.spreadsheetml.sheet",
    };
  }
  if (extension === "pdf") {
    return { mimeType: "application/pdf", UTI: "com.adobe.pdf" };
  }
  return {};
};

// The one download-and-share path for every export (shift report, körjournal,
// invoices, offers, egenkontroll, any document): downloads with the auth token
// and opens the share sheet with the right type for pdf/xlsx.
export const downloadAndShareFile = async ({
  url,
  fileName,
  dialogTitle = "Download document",
  requireAuth = false,
  errorMessage = "Failed to download document.",
}) => {
  if (!url) {
    throw new Error("Document url is missing.");
  }

  const token = await getToken();
  if (requireAuth && !token) {
    throw new Error("Authentication token is missing.");
  }

  const baseDirectory =
    FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!baseDirectory) {
    throw new Error("Local file storage is unavailable on this device.");
  }

  const safeName = sanitizeFileName(fileName || getDocumentNameFromUrl(url));
  const downloadResult = await FileSystem.downloadAsync(
    url,
    `${baseDirectory}${safeName}`,
    {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    },
  );

  if (downloadResult.status < 200 || downloadResult.status >= 300) {
    throw new Error(errorMessage);
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(downloadResult.uri, {
      ...getShareType(safeName),
      dialogTitle,
    });
  }

  return downloadResult;
};

export const downloadAndShareDocument = ({ url, fileName }) =>
  downloadAndShareFile({ url, fileName });

// Opens a document the same way everywhere: images and PDFs in the in-app
// preview, anything else in the system handler.
export const openDocument = async ({ navigation, document, t }) => {
  if (!document?.url) {
    Alert.alert(
      t("project.documentUnavailableTitle"),
      t("project.documentUnavailableMessage"),
    );
    return;
  }

  try {
    if (
      document.isImage ||
      isImageDocument(document) ||
      isPdfDocument(document)
    ) {
      navigation.navigate("DocumentPreview", { document });
      return;
    }

    await Linking.openURL(document.url);
  } catch (error) {
    console.error("Failed to open document:", error);
    Alert.alert(t("project.openErrorTitle"), t("project.openErrorMessage"));
  }
};
