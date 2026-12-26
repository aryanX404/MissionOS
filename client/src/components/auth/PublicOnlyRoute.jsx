import { Navigate } from "react-router-dom";
import { STORAGE_KEYS } from "../../utils/storage";

// Landing, login and signup: someone who is already logged in goes to Today.
const PublicOnlyRoute = ({ children }) => {
  let token = null;
  try {
    token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  } catch {
    // Storage blocked: treat as logged out.
  }
  return token ? <Navigate to="/dashboard" replace /> : children;
};

export default PublicOnlyRoute;
