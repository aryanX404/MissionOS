export const STORAGE_KEYS = {
    TOKEN: "missionos_token",
    USER: "missionos_user",
};

export const getStoredUser = () => {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.USER)) || null;
    } catch {
        return null;
    }
};

export const saveUser = (user) => {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    // Let other components (e.g. the Header) know the user changed.
    window.dispatchEvent(new Event("missionos:user"));
};

// Also removes the offline copies of today's plan and habits, and any
// ticks waiting to sync, and stops class reminders, so the next person on this device sees nothing.
export const clearSession = () => {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    Object.keys(localStorage)
        .filter((k) => k.startsWith("missionos-cache:") || k === "missionos-outbox")
        .forEach((k) => localStorage.removeItem(k));
    navigator.serviceWorker
        ?.getRegistration()
        .then((registration) => registration?.pushManager?.getSubscription())
        .then((subscription) => subscription?.unsubscribe())
        .catch(() => {});
};
