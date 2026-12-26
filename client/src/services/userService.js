import { get, patch, del } from "./api";
import { saveUser } from "../utils/storage";

export const getMe = async () => {
  const { user } = await get("/auth/me");
  saveUser(user);
  return user;
};

export const updateProfile = async (updates) => {
  const { user } = await patch("/auth/profile", updates);
  saveUser(user);
  return user;
};

export const changePassword = (currentPassword, newPassword) =>
  patch("/auth/password", { currentPassword, newPassword });

// Password accounts confirm with the password; Google-only ones with their email.
export const deleteAccount = (password, email) => del("/auth/account", { password, email });

// Onboarding answers: { profile, focusAreas, done }
export const saveOnboarding = async (answers) => {
  const { user } = await patch("/auth/onboarding", answers);
  saveUser(user);
  return user;
};
