import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { getToken, getUser } from "../utils/storage";
import api, { API_BASE_URL } from "./api";
import { rememberTripsGpsSupport } from "../utils/tripsGpsSupport";

const getMultipartConfig = (payload) =>
  typeof FormData !== "undefined" && payload instanceof FormData
    ? {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    : undefined;

const buildQueryString = (params = {}) => {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.append(key, String(value));
    }
  });

  return searchParams.toString();
};

const sanitizeFilePart = (value) =>
  String(value || "")
    .trim()
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

const buildExportFileName = ({
  format = "pdf",
  from,
  to,
  month,
  dates,
  workerName,
  projectName,
}) => {
  const extension = format === "excel" ? "xlsx" : "pdf";
  const rangePart =
    sanitizeFilePart(
      month ||
        dates?.replace(/,/g, "-") ||
        `${from || "from"}-${to || "to"}` ||
        "all-time",
    ) || "all-time";
  const workerPart = sanitizeFilePart(workerName);
  const projectPart = sanitizeFilePart(projectName);
  const nameParts = [
    format === "tidsunderlag" ? "tidsunderlag" : "shift-report",
    rangePart,
    workerPart,
    projectPart,
  ].filter(Boolean);

  return `${nameParts.join("-")}.${extension}`;
};

const ownUserId = async () => {
  const user = await getUser();
  return user?._id || user?.id || user?.userId || undefined;
};

export const shiftService = {
  start: async (projectId) => {
    const { data } = await api.post("/shifts/start", { projectId });
    return data;
  },

  pause: async (shiftId, payload = {}) => {
    const { data } = await api.post(`/shifts/${shiftId}/pause`, payload);
    return data;
  },

  resume: async (shiftId, payload = {}) => {
    const { data } = await api.post(`/shifts/${shiftId}/resume`, payload);
    return data;
  },

  complete: async (shiftId, payload = {}) => {
    const { data } = await api.post(`/shifts/${shiftId}/complete`, payload);
    return data;
  },

  getCurrent: async (projectId) => {
    const { data } = await api.get("/shifts/current", {
      params: projectId ? { projectId } : undefined,
    });
    return rememberTripsGpsSupport(data);
  },

  getMonths: async (params = {}) => {
    const { data } = await api.get("/shifts/months", { params });
    return data;
  },

  getHistory: async (params = {}) => {
    const { data } = await api.get("/shifts/history", { params });
    return rememberTripsGpsSupport(data);
  },

  list: async (params = {}) => {
    const { data } = await api.get("/shifts/list", { params });
    return rememberTripsGpsSupport(data);
  },

  exportReport: async ({
    format = "pdf",
    workerName,
    projectName,
    ...params
  } = {}) => {
    const token = await getToken();
    if (!token) {
      throw new Error("Authentication token is missing.");
    }

    const baseDirectory =
      FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!baseDirectory) {
      throw new Error("Local file storage is unavailable on this device.");
    }

    const fileName = buildExportFileName({
      format,
      workerName,
      projectName,
      ...params,
    });
    const queryString = buildQueryString({ format, ...params });
    const url = `${API_BASE_URL}/shifts/export${queryString ? `?${queryString}` : ""}`;
    const downloadResult = await FileSystem.downloadAsync(
      url,
      `${baseDirectory}${fileName}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (downloadResult.status < 200 || downloadResult.status >= 300) {
      throw new Error("Failed to generate shift export.");
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(downloadResult.uri, {
        mimeType:
          format === "excel"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "application/pdf",
        dialogTitle: "Share shift report",
        UTI:
          format === "excel"
            ? "org.openxmlformats.spreadsheetml.sheet"
            : "com.adobe.pdf",
      });
    }

    return downloadResult;
  },

  // Körjournal rows (the worker's own trips) for a period: rows, totalKm, gpsKm.
  // The server needs workerId from anyone but a worker (an admin got 400 and
  // an empty körjournal): default to the signed-in user's own.
  getKorjournal: async ({ from, to, workerId } = {}) => {
    const { data } = await api.get("/shifts/korjournal", {
      params: { from, to, workerId: workerId || (await ownUserId()) },
    });
    return data;
  },

  // Körjournal — the worker's own car trips for a period as a PDF,
  // downloaded and handed to the share sheet, the same way as exportReport.
  downloadKorjournal: async ({ from, to, workerId, format = "pdf" } = {}) => {
    const isXlsx = format === "excel";
    const token = await getToken();
    if (!token) {
      throw new Error("Authentication token is missing.");
    }

    const baseDirectory =
      FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!baseDirectory) {
      throw new Error("Local file storage is unavailable on this device.");
    }

    const fileName = `korjournal-${sanitizeFilePart(from)}_${sanitizeFilePart(to)}.${isXlsx ? "xlsx" : "pdf"}`;
    const queryString = buildQueryString({
      from,
      to,
      workerId: workerId || (await ownUserId()),
    });
    const downloadResult = await FileSystem.downloadAsync(
      `${API_BASE_URL}/shifts/korjournal/${isXlsx ? "xlsx" : "pdf"}?${queryString}`,
      `${baseDirectory}${fileName}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (downloadResult.status < 200 || downloadResult.status >= 300) {
      throw new Error("Failed to download the körjournal.");
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(downloadResult.uri, {
        mimeType: isXlsx
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "application/pdf",
        dialogTitle: "Körjournal",
        UTI: isXlsx
          ? "org.openxmlformats.spreadsheetml.sheet"
          : "com.adobe.pdf",
      });
    }

    return downloadResult;
  },

  // ÄTA options for the shift's project — number and title only.
  getAtaOptions: async (shiftId) => {
    const { data } = await api.get(`/shifts/${shiftId}/ata-options`);
    return data;
  },

  // Godkänn / Neka a day's övertid. Denied overtime becomes normal hours.
  // Godkänn / Neka a day's OB; Neka turns the OB hours into normal ones.
  decideOb: async (shiftId, approved) => {
    const { data } = await api.patch(`/shifts/${shiftId}/ob`, { approved });
    return data;
  },

  decideOvertime: async (shiftId, approved) => {
    const { data } = await api.patch(`/shifts/${shiftId}/overtime`, {
      approved,
    });
    return data;
  },

  // Manager attest of a day's hours.
  setApproval: async (shiftId, approved) => {
    const { data } = await api.patch(`/shifts/${shiftId}/approval`, {
      approved,
    });
    return data;
  },

  // The worker's most recently reported day — backs "copy yesterday".
  getLastDayReport: async () => {
    const { data } = await api.get("/shifts/last-report");
    return data;
  },

  // Dagens rapport — pay bucket, travel and the day's diary line. Only the
  // fields passed are written, so a section can be saved on its own.
  saveDayReport: async (shiftId, report) => {
    const { data } = await api.patch(`/shifts/${shiftId}/report`, report);
    return data;
  },

  setManualHours: async (shiftId, durationMs) => {
    const { data } = await api.post(`/shifts/${shiftId}/manual-hours`, {
      durationMs,
    });
    return data;
  },

  // Create (or update) a manual-hours entry for a specific date, with no
  // clock-in. Workers may only pass their own workerId. Upserts by
  // worker+project+date on the backend. overtimeMs / obMs are the parts of the
  // hours that are övertid / OB; travel and per diem are the day's travel pay.
  addManualHours: async ({
    workerId,
    projectId,
    date,
    durationMs,
    overtimeMs,
    obMs,
    travelMinutes,
    travelKm,
    perDiem,
    dayNote,
  }) => {
    const { data } = await api.post("/shifts/manual", {
      workerId,
      projectId,
      date,
      durationMs,
      overtimeMs,
      obMs,
      travelMinutes,
      travelKm,
      perDiem,
      dayNote,
    });
    return data;
  },

  uploadPhotos: async (shiftId, files) => {
    const formData = new FormData();

    files.forEach((file, index) => {
      formData.append("photos", {
        uri: file.uri,
        name: file.name || `shift-photo-${index + 1}.jpg`,
        type: file.mimeType || file.type || "image/jpeg",
      });
    });

    const { data } = await api.post(
      `/shifts/${shiftId}/photos`,
      formData,
      getMultipartConfig(formData),
    );

    return data;
  },
};

export default shiftService;
