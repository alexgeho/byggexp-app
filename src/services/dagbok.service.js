import api, { API_BASE_URL } from "./api";
import { downloadAndShareFile } from "../utils/documentPreview";

// Dagbok — the site diary, one entry per day and order. Backend: /dagbok.
const pdfName = (projectName, from, to) => {
  const slug =
    String(projectName || "order")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "order";
  const period =
    from && to ? (from === to ? `-${from}` : `-${from}_${to}`) : "";
  return `byggdagbok-${slug}${period}.pdf`;
};

export const dagbokService = {
  getAll: async (projectId) => {
    const { data } = await api.get("/dagbok", { params: { projectId } });
    return Array.isArray(data) ? data : [];
  },
  create: async (payload) => {
    const { data } = await api.post("/dagbok", payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/dagbok/${id}`, payload);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/dagbok/${id}`);
    return data;
  },
  // Suggested weather (order address) and crew (that day's shifts).
  prefill: async (projectId, date) => {
    const { data } = await api.get("/dagbok/prefill", {
      params: { projectId, date },
    });
    return data || {};
  },
  sign: async (id) => {
    const { data } = await api.post(`/dagbok/${id}/sign`);
    return data;
  },
  unsign: async (id) => {
    const { data } = await api.delete(`/dagbok/${id}/sign`);
    return data;
  },
  // file = { uri, name, mimeType } → the updated entry.
  uploadPhoto: async (id, file) => {
    const body = new FormData();
    body.append("file", {
      uri: file.uri,
      name: file.name || `dagbok-${Date.now()}.jpg`,
      type: file.mimeType || file.type || "image/jpeg",
    });
    const { data } = await api.post(`/dagbok/${id}/photo`, body, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120000,
    });
    return data;
  },
  // The diary PDF (whole order, or from–to) → the share sheet.
  downloadPdf: ({ projectId, projectName, from, to }) => {
    const params = new URLSearchParams({ projectId });
    if (from) params.append("from", from);
    if (to) params.append("to", to);
    return downloadAndShareFile({
      url: `${API_BASE_URL}/dagbok/pdf?${params.toString()}`,
      fileName: pdfName(projectName, from, to),
      dialogTitle: "Dagbok",
      requireAuth: true,
      errorMessage: "Failed to download the diary.",
    });
  },
};

export { pdfName as dagbokPdfName };
export default dagbokService;
