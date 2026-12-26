// "Add to Home Screen": Chrome on Android fires `beforeinstallprompt` once the
// app is installable; we keep the event so the hint's Install button can use
// it. iPhone Safari has no such event: the hint explains the Share menu.
let deferred = null;
const listeners = new Set();

export const watchInstallPrompt = () => {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((fn) => fn());
  });
};

export const canPrompt = () => Boolean(deferred);
export const onInstallChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const promptInstall = async () => {
  if (!deferred) return false;
  const event = deferred;
  deferred = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === "accepted";
};

export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export const isPhone = () => window.matchMedia?.("(max-width: 900px) and (pointer: coarse)").matches;
