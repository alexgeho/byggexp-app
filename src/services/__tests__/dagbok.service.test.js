import { dagbokService, dagbokPdfName } from "../dagbok.service";
import { downloadAndShareFile } from "../../utils/documentPreview";
import api from "../api";

jest.mock("../api", () => ({
  __esModule: true,
  API_BASE_URL: "https://api.test",
  default: {
    get: jest.fn(() => Promise.resolve({ data: [] })),
    post: jest.fn(() => Promise.resolve({ data: { _id: "e1" } })),
    put: jest.fn(() => Promise.resolve({ data: { _id: "e1" } })),
    delete: jest.fn(() => Promise.resolve({ data: {} })),
  },
}));
jest.mock("../../utils/documentPreview", () => ({
  downloadAndShareFile: jest.fn(() => Promise.resolve({})),
}));

describe("dagbokService", () => {
  beforeEach(() => jest.clearAllMocks());

  it("PDF of the whole order", async () => {
    await dagbokService.downloadPdf({
      projectId: "p1",
      projectName: "Villa Ängsvägen 3",
    });
    expect(downloadAndShareFile).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.test/dagbok/pdf?projectId=p1",
        fileName: "byggdagbok-Villa-Angsvagen-3.pdf",
        requireAuth: true,
      }),
    );
  });

  it("PDF of one day (from = to = date)", async () => {
    await dagbokService.downloadPdf({
      projectId: "p1",
      projectName: "Villa",
      from: "2026-12-08",
      to: "2026-12-08",
    });
    expect(downloadAndShareFile).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.test/dagbok/pdf?projectId=p1&from=2026-12-08&to=2026-12-08",
        fileName: "byggdagbok-Villa-2026-12-08.pdf",
      }),
    );
  });

  it("pdf name of a period and of an unnamed order", () => {
    expect(dagbokPdfName("", "2026-12-01", "2026-12-08")).toBe(
      "byggdagbok-order-2026-12-01_2026-12-08.pdf",
    );
  });

  it("prefill asks for the order and the day", async () => {
    api.get.mockResolvedValueOnce({ data: { weather: "Sol" } });
    await expect(dagbokService.prefill("p1", "2026-12-08")).resolves.toEqual({
      weather: "Sol",
    });
    expect(api.get).toHaveBeenCalledWith("/dagbok/prefill", {
      params: { projectId: "p1", date: "2026-12-08" },
    });
  });

  it("sign / unsign hit the day's sign route", async () => {
    await dagbokService.sign("e1");
    expect(api.post).toHaveBeenCalledWith("/dagbok/e1/sign");
    await dagbokService.unsign("e1");
    expect(api.delete).toHaveBeenCalledWith("/dagbok/e1/sign");
  });

  it("photo goes as multipart field `file`", async () => {
    await dagbokService.uploadPhoto("e1", {
      uri: "file:///a.jpg",
      name: "a.jpg",
      mimeType: "image/jpeg",
    });
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe("/dagbok/e1/photo");
    expect(body).toBeInstanceOf(FormData);
    expect(config.headers["Content-Type"]).toBe("multipart/form-data");
  });

  it("getAll always gives an array", async () => {
    api.get.mockResolvedValueOnce({ data: null });
    await expect(dagbokService.getAll("p1")).resolves.toEqual([]);
  });
});
