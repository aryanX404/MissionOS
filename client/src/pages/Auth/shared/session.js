import { STORAGE_KEYS, saveUser } from "../../../utils/storage";

// After login / signup: keep the session, then onboarding or Today.
export const startSession = (data, navigate) => {
  localStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
  saveUser(data.user);
  navigate(data.user.isSetupCompleted ? "/dashboard" : "/setup", { replace: true });
};

// "Weak" / "Okay" / "Strong" for a new password (a hint, not a rule).
export const passwordStrength = (value = "") => {
  if (!value) return null;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  if (value.length < 8) return { level: 0, label: "Too short: use at least 8 characters" };
  if (value.length >= 12 && kinds >= 3) return { level: 3, label: "Strong" };
  if (kinds >= 2 || value.length >= 12) return { level: 2, label: "Okay: longer or mixed is stronger" };
  return { level: 1, label: "Weak: add numbers, symbols or length" };
};
