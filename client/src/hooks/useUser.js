import { useMemo, useSyncExternalStore } from "react";
import { STORAGE_KEYS } from "../utils/storage";

const subscribe = (onChange) => {
  window.addEventListener("missionos:user", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("missionos:user", onChange);
    window.removeEventListener("storage", onChange);
  };
};

// The stored user, updated when it's saved (setup, Settings, another tab).
const useUser = () => {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(STORAGE_KEYS.USER));
  return useMemo(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, [raw]);
};

export default useUser;
