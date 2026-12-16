// A tiny in-memory cache for API reads ("stale while revalidate").
//
// Going Today -> Goals -> Today shows the saved Today data at once and
// refreshes it in the background. Two components asking for the same key at
// the same time share one request (this also covers React StrictMode's
// double effects in development). Cleared on logout (a full reload).

const entries = new Map(); // key -> { data, promise, at }
const listeners = new Map(); // key -> Set(fn)

const notify = (key) => listeners.get(key)?.forEach((fn) => fn(entries.get(key)?.data));

export const peek = (key) => entries.get(key)?.data;

// Fetch (or join the request already in flight) and store the result.
export const load = (key, fetcher) => {
  const entry = entries.get(key) || {};
  if (entry.promise) return entry.promise;

  entry.promise = fetcher()
    .then((data) => {
      entries.set(key, { data, at: Date.now() });
      notify(key);
      return data;
    })
    .finally(() => {
      const e = entries.get(key);
      if (e) delete e.promise;
    });
  entries.set(key, entry);
  return entry.promise;
};

// Local changes (a ticked task) go into the cache too, so they survive navigation.
export const write = (key, updater) => {
  const entry = entries.get(key) || {};
  const data = typeof updater === "function" ? updater(entry.data) : updater;
  entries.set(key, { ...entry, data, at: entry.at || Date.now() });
  notify(key);
};

export const forget = (key) => entries.delete(key);

export const subscribe = (key, fn) => {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(fn);
  return () => listeners.get(key).delete(fn);
};
