import { createDedupedGet } from "../dedupeGet";

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("createDedupedGet", () => {
  it("shares one request between identical GETs in flight", async () => {
    const pending = deferred();
    const rawGet = jest.fn(() => pending.promise);
    const get = createDedupedGet(rawGet, async () => "token-a");

    const first = get("/tasks");
    const second = get("/tasks");
    // Let both callers reach the in-flight map.
    await Promise.resolve();
    await Promise.resolve();
    pending.resolve({ status: 200, data: [{ id: 2 }, { id: 1 }] });

    const [a, b] = await Promise.all([first, second]);
    expect(rawGet).toHaveBeenCalledTimes(1);
    expect(a.data).toEqual([{ id: 2 }, { id: 1 }]);
    expect(b.data).toEqual([{ id: 2 }, { id: 1 }]);
    // Each caller owns its array: sorting one leaves the other alone.
    a.data.sort((x, y) => x.id - y.id);
    expect(b.data.map((item) => item.id)).toEqual([2, 1]);
  });

  it("asks the server again once the previous request has settled", async () => {
    const rawGet = jest.fn(async () => ({ data: [] }));
    const get = createDedupedGet(rawGet, async () => "t");

    await get("/tasks");
    await get("/tasks");
    expect(rawGet).toHaveBeenCalledTimes(2);
  });

  it("keeps different params, urls and tokens apart", async () => {
    const rawGet = jest.fn(async (url, config) => ({
      data: { url, params: config?.params ?? null },
    }));
    let token = "a";
    const get = createDedupedGet(rawGet, async () => token);

    const calls = [
      get("/shifts/list", { params: { dates: "2026-12-05" } }),
      get("/shifts/list", { params: { dates: "2026-12-04" } }),
      get("/shifts/list"),
    ];
    token = "b";
    calls.push(get("/shifts/list"));
    await Promise.all(calls);
    expect(rawGet).toHaveBeenCalledTimes(4);
  });

  it("passes requests with other config straight through", async () => {
    const rawGet = jest.fn(async () => ({ data: "blob" }));
    const get = createDedupedGet(rawGet, async () => "t");
    const config = { responseType: "blob" };

    await Promise.all([get("/file", config), get("/file", config)]);
    expect(rawGet).toHaveBeenCalledTimes(2);
    expect(rawGet).toHaveBeenCalledWith("/file", config);
  });

  it("rejects every waiting caller and then forgets the failure", async () => {
    const pending = deferred();
    const rawGet = jest
      .fn()
      .mockImplementationOnce(() => pending.promise)
      .mockImplementationOnce(async () => ({ data: "ok" }));
    const get = createDedupedGet(rawGet, async () => "t");

    const first = get("/tasks");
    const second = get("/tasks");
    await Promise.resolve();
    await Promise.resolve();
    pending.reject(new Error("offline"));

    await expect(first).rejects.toThrow("offline");
    await expect(second).rejects.toThrow("offline");
    await expect(get("/tasks")).resolves.toEqual({ data: "ok" });
    expect(rawGet).toHaveBeenCalledTimes(2);
  });
});
