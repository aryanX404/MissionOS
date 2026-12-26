import { useSyncExternalStore } from "react";

const subscribe = (onChange) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

// true / false as the browser goes on- and offline.
const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine);

export default useOnline;
