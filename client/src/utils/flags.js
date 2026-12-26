// Small "already seen" flags in localStorage (banner dismissed, confetti shown).
const PREFIX = "missionos-";

export const hasFlag = (name) => {
  try {
    return localStorage.getItem(PREFIX + name) === "1";
  } catch {
    return false;
  }
};

export const setFlag = (name) => {
  try {
    localStorage.setItem(PREFIX + name, "1");
  } catch {
    // storage blocked: the flag just isn't remembered
  }
};

// true the first time it's called for `name`, false after that.
export const flagOnce = (name) => {
  if (hasFlag(name)) return false;
  setFlag(name);
  return true;
};
