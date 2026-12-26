import { useEffect, useRef, useState } from "react";
import styles from "./Toast.module.css";
import { TOAST_EVENT as EVENT } from "../../../utils/toast";

// One toast at a time, at the bottom of the screen. See utils/toast.js.
// A toast with an action (Undo) stays 5 s; when it goes away without the
// action being used, its `onExpire` runs (e.g. the delete is sent then).
export const Toaster = () => {
  const [toast, setToast] = useState(null);
  const current = useRef(null);
  const timer = useRef();
  const finishRef = useRef(null);

  useEffect(() => {
    const finish = (used) => {
      const t = current.current;
      current.current = null;
      clearTimeout(timer.current);
      setToast(null);
      if (t && !used) t.onExpire?.();
    };

    const onToast = (e) => {
      finish(false);
      const t = { ...e.detail, key: Date.now() };
      current.current = t;
      setToast(t);
      timer.current = setTimeout(() => finish(false), t.duration || (t.action ? 5000 : 3500));
    };

    // Leaving the page: run pending changes now rather than lose them.
    const onHide = () => current.current?.action && finish(false);

    window.addEventListener(EVENT, onToast);
    window.addEventListener("pagehide", onHide);
    finishRef.current = finish;
    return () => {
      window.removeEventListener(EVENT, onToast);
      window.removeEventListener("pagehide", onHide);
      finish(false);
    };
  }, []);

  const runAction = () => {
    const t = current.current;
    finishRef.current?.(true);
    t?.action?.onClick();
  };

  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toast && (
        <div key={toast.key} className={styles.toast}>
          <span>{toast.message}</span>
          {toast.action && (
            <button className={styles.action} onClick={runAction}>
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
