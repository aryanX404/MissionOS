import { useCallback, useEffect, useSyncExternalStore } from "react";

// Theme choice: "light", "dark" or "system" (follow the OS).
// index.html applies it before React renders; this hook keeps it in sync.
const KEY = "missionos-theme";
const EVENT = "missionos:theme";
const media = () => window.matchMedia?.("(prefers-color-scheme: dark)");

const readChoice = () => {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
};

const resolve = (choice) => (choice === "system" ? (media()?.matches ? "dark" : "light") : choice);

const apply = (choice) => {
  const theme = resolve(choice);
  document.documentElement.setAttribute("data-theme", theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0d1015" : "#f5f6f8");
};

const subscribe = (callback) => {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
};

const useTheme = () => {
  const choice = useSyncExternalStore(subscribe, readChoice, () => "system");

  // Follow the OS while the choice is "system".
  useEffect(() => {
    apply(choice);
    if (choice !== "system") return;
    const query = media();
    const onChange = () => apply("system");
    query?.addEventListener("change", onChange);
    return () => query?.removeEventListener("change", onChange);
  }, [choice]);

  const setChoice = useCallback((next) => {
    try {
      if (next === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      // Private mode / storage full: the theme still applies for this visit.
    }
    apply(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { choice, theme: resolve(choice), setChoice };
};

export default useTheme;
