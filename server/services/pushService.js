// Notifications that arrive even when MissionOS is closed (Web Push).
// The browser gives us an endpoint; we post an encrypted message to it and the
// service worker (client/public/sw.js) shows it.
import { generateVAPIDKeys, sendNotification } from "web-push";
import PushKeys from "../models/PushKeys.js";
import PushSubscription from "../models/PushSubscription.js";

// Only the browsers' own push services: the server posts to this address, so
// it must not be any URL a client likes.
const PUSH_HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge on Android, Brave, Opera
  "push.services.mozilla.com", // Firefox
  "notify.windows.com", // Edge
  "push.apple.com", // Safari
];

export const isPushEndpoint = (value) => {
  try {
    const { protocol, hostname, port } = new URL(value);
    return protocol === "https:" && !port && PUSH_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
};

let ready = null;

// The key pair, made the first time it's needed.
const loadKeys = () => {
  ready ??= (async () => {
    const fresh = generateVAPIDKeys();
    // $setOnInsert: two servers starting together still agree on one pair.
    const keys = await PushKeys.findOneAndUpdate(
      { _id: "vapid" },
      { $setOnInsert: fresh },
      { upsert: true, new: true },
    ).lean();
    return {
      subject: process.env.PUSH_CONTACT || "mailto:admin@example.com",
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
    };
  })().catch((error) => {
    ready = null; // try again next time
    throw error;
  });
  return ready;
};

// The browser needs this one to subscribe.
export const publicPushKey = async () => (await loadKeys()).publicKey;

// Sends to every device of a user; returns how many accepted it.
// `ttl`: seconds the push service may hold it for a device that's offline.
export const sendPush = async (userId, message, { ttl = 900 } = {}) => {
  const vapidDetails = await loadKeys();
  const devices = await PushSubscription.find({ user: userId }).lean();
  const results = await Promise.all(
    devices.map(async ({ _id, endpoint, keys }) => {
      try {
        await sendNotification({ endpoint, keys }, JSON.stringify(message), {
          vapidDetails,
          TTL: ttl,
          urgency: "high",
          timeout: 10000,
        });
        return true;
      } catch (error) {
        // 404 / 410: the user turned notifications off or cleared the browser.
        if (error.statusCode === 404 || error.statusCode === 410) await PushSubscription.deleteOne({ _id });
        else console.error(`Push failed: ${error.statusCode || ""} ${error.message}`);
        return false;
      }
    }),
  );
  return results.filter(Boolean).length;
};
