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

export const deleteAccount = (password) => del("/auth/account", { password });
