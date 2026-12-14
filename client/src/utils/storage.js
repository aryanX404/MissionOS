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

export const clearSession = () => {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
};
