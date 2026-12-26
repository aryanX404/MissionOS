import axios from "axios";
import { STORAGE_KEYS, clearSession } from "../utils/storage";

// One axios instance for the whole app.
// - baseURL: every service just writes "/goals", "/habits", ...
// - request interceptor: adds the JWT to every request
// - response interceptor: logs out on 401 and turns errors into readable messages
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearSession();
      window.location.href = "/login";
    }

    // Prefer the server's message ("Title is required.") over axios' generic one.
    // No response at all: the device is offline or the server can't be reached.
    const offline = !error.response;
    const message = offline ? "You're offline." : error.response.data?.message || error.message;
    return Promise.reject(Object.assign(new Error(message), { offline }));
  },
);

// Small helper: `const goals = await get("/goals")` instead of `(await api.get(...)).data`
export const get = (url, params) => api.get(url, { params }).then((r) => r.data);
export const post = (url, body) => api.post(url, body).then((r) => r.data);
export const patch = (url, body) => api.patch(url, body).then((r) => r.data);
export const put = (url, body) => api.put(url, body).then((r) => r.data);
export const del = (url, body) => api.delete(url, { data: body }).then((r) => r.data);

export default api;
