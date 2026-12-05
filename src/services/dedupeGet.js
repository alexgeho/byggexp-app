// Share one network request between identical GETs that are in flight at the
// same time. Home mounts several cards that each ask for the same list on
// focus (/tasks from the tasks card, the "my work" card, the button badges and
// the onboarding checklist; /projects/my from three of them…) — without this
// every one of them went out as its own request.
//
// Only a request that is still running is shared; nothing is cached after it
// settles, so the next focus always asks the server again. Each caller gets
// its own copy of the top-level array/object, so one caller sorting or
// filtering the result in place can't reorder another caller's list.
//
// A GET is shared only when its config carries nothing but `params` (custom
// headers, responseType, signal… go straight through), and the key includes
// the auth token so a request from one session never answers another.

const copyData = (data) => {
  if (Array.isArray(data)) return [...data];
  if (data && typeof data === "object") return { ...data };
  return data;
};

const isShareable = (config) =>
  !config || Object.keys(config).every((key) => key === "params");

export function createDedupedGet(rawGet, getAuthKey) {
  const inflight = new Map();

  return async function dedupedGet(url, config) {
    if (!isShareable(config)) {
      return rawGet(url, config);
    }

    const authKey = getAuthKey ? await getAuthKey() : "";
    const key = `${authKey || ""}\u0000${url}\u0000${JSON.stringify(
      config?.params ?? null,
    )}`;

    let pending = inflight.get(key);
    if (!pending) {
      pending = Promise.resolve()
        .then(() => rawGet(url, config))
        .finally(() => {
          if (inflight.get(key) === pending) {
            inflight.delete(key);
          }
        });
      inflight.set(key, pending);
    }

    const response = await pending;
    return response && typeof response === "object"
      ? { ...response, data: copyData(response.data) }
      : response;
  };
}
