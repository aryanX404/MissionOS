// "Continue with Google" (Google Identity Services). Google's own button
// returns an ID token; the server verifies it. Renders nothing when the
// server has no GOOGLE_CLIENT_ID.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAuthConfig, googleLogin } from "../../../services/authService";
import useTheme from "../../../hooks/useTheme";
import { startSession } from "./session";
import styles from "./Auth.module.css";

const SCRIPT = "https://accounts.google.com/gsi/client";
let scriptPromise = null;
const loadScript = () =>
  (scriptPromise ||= new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.async = true;
    tag.onload = resolve;
    tag.onerror = () => {
      scriptPromise = null;
      reject(new Error("Couldn't load Google sign-in. Check your connection."));
    };
    document.head.appendChild(tag);
  }));

const GoogleButton = ({ onError, onReady }) => {
  const navigate = useNavigate();
  const box = useRef(null);
  const [clientId, setClientId] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const { theme } = useTheme();

  useEffect(() => {
    getAuthConfig()
      .then((c) => setClientId(c.googleClientId || null))
      .catch(() => setClientId(null));
  }, []);

  useEffect(() => {
    if (!clientId) {
      if (clientId === null) onReady?.(false);
      return;
    }
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !box.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          ux_mode: "popup",
          callback: async ({ credential }) => {
            setBusy(true);
            try {
              startSession(await googleLogin(credential), navigate);
            } catch (err) {
              onError?.(err.message);
              setBusy(false);
            }
          },
        });
        box.current.innerHTML = "";
        window.google.accounts.id.renderButton(box.current, {
          type: "standard",
          theme: theme === "dark" ? "filled_black" : "filled_blue",
          size: "large",
          text: "continue_with",
          shape: "pill",
          width: Math.min(400, box.current.clientWidth || 320),
        });
        onReady?.(true);
      })
      .catch((err) => {
        onError?.(err.message);
        onReady?.(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, theme, navigate, onError, onReady]);

  if (clientId === null) return null;
  return (
    <div className={styles.google} aria-busy={busy}>
      <div ref={box} className={styles.googleBox} />
      {busy && <p className={styles.hint}>Signing you in…</p>}
    </div>
  );
};

export default GoogleButton;
