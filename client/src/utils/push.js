// Notifications on this device (Web Push): the daily plan, nudges and class
// reminders. public/sw.js shows them, even when MissionOS is closed.
import { getPushKey, removePushDevice, savePushDevice } from "../services/collegeService";

export const pushSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// main.jsx registers the worker in production only. In development "?dev"
// gives the same worker without its offline cache (see public/sw.js).
const worker = async () => {
  const registration =
    (await navigator.serviceWorker.getRegistration()) ||
    (await navigator.serviceWorker.register(import.meta.env.PROD ? "/sw.js" : "/sw.js?dev"));
  await navigator.serviceWorker.ready;
  return registration;
};

const toBytes = (base64url) => {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
};

const currentSubscription = async () => {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
};

// "unsupported" | "blocked" | "on" | "off"
export const pushState = async () => {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const subscription = await currentSubscription();
  if (!subscription || Notification.permission !== "granted") return "off";
  // Tell the server again: it may have lost this device, or belong to
  // whoever used it before.
  await savePushDevice(subscription.toJSON(), false);
  return "on";
};

// Asks for permission and turns notifications on. Throws a readable error.
// `welcome`: the server sends a first class reminder to show that it works.
export const turnOnPush = async ({ welcome = true } = {}) => {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  const [registration, { publicKey }] = await Promise.all([worker(), getPushKey()]);
  let subscription;
  try {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toBytes(publicKey),
    });
  } catch {
    // An old subscription made with another key blocks a new one.
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    subscription = await registration.pushManager
      .subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) })
      .catch(() => {
        throw new Error("This browser couldn't reach its notification service. Try Chrome, Edge or Firefox.");
      });
  }
  await savePushDevice(subscription.toJSON(), welcome);
  return "on";
};

export const turnOffPush = async () => {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  await removePushDevice(subscription.endpoint).catch(() => {}); // the server drops it on its next try
};
