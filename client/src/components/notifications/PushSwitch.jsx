import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import ui from "../ui/ui.module.css";
import styles from "./PushSwitch.module.css";
import { isIOS, isStandalone } from "../../utils/install";
import { pushState, turnOffPush, turnOnPush } from "../../utils/push";
import { showToast } from "../../utils/toast";

const TEXT = {
  off: "Get your plan at 5 AM, and a nudge when tasks start piling up.",
  on: "Notifications are on for this device.",
  blocked: "Notifications are blocked for MissionOS. Allow them in this browser's site settings, then come back.",
  unsupported: "This browser can't show notifications. Try Chrome, Edge or Firefox.",
};

// Turns notifications on or off for this device (the daily plan and, for
// students, class reminders). `onDismiss`: shown as a hint that goes away once
// they're on, can't be, or the user says "Not now".
const PushSwitch = ({ onDismiss }) => {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    pushState()
      .then(setState)
      .catch(() => setState("off"));
  }, []);

  const needsInstall = state === "unsupported" && isIOS() && !isStandalone();
  if (!state || (onDismiss && state !== "off" && !needsInstall)) return null;

  const toggle = async () => {
    try {
      setBusy(true);
      if (state === "on") {
        await turnOffPush();
        setState("off");
        return;
      }
      const next = await turnOnPush({ welcome: false });
      setState(next);
      if (next === "on") showToast("Done. See you at 5 AM.");
      if (next === "blocked") showToast(TEXT.blocked);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.push}>
      <BellRing size={20} aria-hidden="true" />
      <p>
        {needsInstall
          ? "On iPhone, add MissionOS to your Home Screen first (Share, then “Add to Home Screen”). Notifications work from there."
          : TEXT[state]}
      </p>
      <div className={styles.actions}>
        {(state === "on" || state === "off") && (
          <button type="button" className={state === "on" ? ui.btnGhost : ui.btn} onClick={toggle} disabled={busy}>
            {state === "on" ? "Turn off" : busy ? "Turning on…" : "Turn on"}
          </button>
        )}
        {onDismiss && (
          <button type="button" className={ui.btnGhost} onClick={onDismiss} disabled={busy}>
            Not now
          </button>
        )}
      </div>
    </div>
  );
};

export default PushSwitch;
