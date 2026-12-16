// Short-lived in-memory cache of logged-in users, so the auth check doesn't
// need a database round trip on every request (one round trip is ~200 ms
// from here to the cluster). Entries expire after 60 s and are dropped as
// soon as the user is changed (see the hooks in models/User.js).

const TTL_MS = 60 * 1000;
const cache = new Map(); // id -> { user (plain object, no password), expires }

export const getCachedUser = (id) => {
  const entry = cache.get(String(id));
  if (!entry || entry.expires < Date.now()) return null;
  return entry.user;
};

export const cacheUser = (user) => {
  cache.set(String(user._id), { user, expires: Date.now() + TTL_MS });
};

export const forgetUser = (id) => {
  if (id) cache.delete(String(id));
};
