// A tiny in-memory cache for API reads ("stale while revalidate").
//
// Going Today -> Goals -> Today shows the saved Today data at once and
// refreshes it in the background. Two components asking for the same key at
// the same time share one request (this also covers React StrictMode's
// double effects in development). Cleared on logout (a full reload).

const entries = new Map(); // key -> { data, promise, at }
const listeners = new Map(); // key -> Set(fn)

// Today's plan, the habits and the college timetable are also kept in localStorage, so the app
// opens with them offline (installed on a phone, no signal).
const STORE = "missionos-cache:";
const persisted = (key) => key.startsWith("today:") || key === "habits" || key === "college";

const save = (key, data) => {
  if (!persisted(key)) return;
  try {
    // Only one day's plan is kept.
    if (key.startsWith("today:")) {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(`${STORE}today:`) && k !== STORE + key)
        .forEach((k) => localStorage.removeItem(k));
    }
    localStorage.setItem(STORE + key, JSON.stringify(data));
  } catch {
    // Storage full or blocked: the in-memory copy still works.
  }
};

const restore = (key) => {
  if (!persisted(key)) return undefined;
  try {
    const raw = localStorage.getItem(STORE + key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
};

const notify = (key) => listeners.get(key)?.forEach((fn) => fn(entries.get(key)?.data));

export const peek = (key) => {
  const entry = entries.get(key);
  if (entry?.data !== undefined) return entry.data;
  const saved = restore(key);
  if (saved !== undefined) entries.set(key, { ...entry, data: saved, at: 0 });
  return saved;
};

// Fetch (or join the request already in flight) and store the result.
export const load = (key, fetcher) => {
  const entry = entries.get(key) || {};
  if (entry.promise) return entry.promise;

  entry.promise = fetcher()
    .then((data) => {
      entries.set(key, { data, at: Date.now() });
      save(key, data);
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
  save(key, data);
  notify(key);
};

export const forget = (key) => entries.delete(key);

export const subscribe = (key, fn) => {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(fn);
  return () => listeners.get(key).delete(fn);
};
