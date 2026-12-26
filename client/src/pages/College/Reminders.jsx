import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import { isIOS, isStandalone } from "../../utils/install";
import { pushState, turnOffPush, turnOnPush } from "../../utils/push";
import { showToast } from "../../utils/toast";

const TEXT = {
  off: "Get a notification 15 minutes before each class, with the instructor and room.",
  on: "You'll be notified on this device 15 minutes before each class.",
  blocked: "Notifications are blocked for MissionOS. Allow them in this browser's site settings, then come back.",
  unsupported: "This browser can't show class reminders. Try Chrome, Edge or Firefox.",
};

// Turns class reminders on or off for this device. `quiet`: show nothing
// once they're on.
const Reminders = ({ quiet = false }) => {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    pushState()
      .then(setState)
      .catch(() => setState("off"));
  }, []);

  if (!state || (quiet && state === "on")) return null;

  const toggle = async () => {
    try {
      setBusy(true);
      if (state === "on") {
        await turnOffPush();
        setState("off");
      } else {
        const next = await turnOnPush();
        setState(next);
        if (next === "on") showToast("Reminders are on for this device.");
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const text =
    state === "unsupported" && isIOS() && !isStandalone()
      ? "On iPhone, add MissionOS to your Home Screen first (Share, then “Add to Home Screen”). Reminders work from there."
      : TEXT[state];

  return (
    <div className={styles.reminders}>
      <BellRing size={20} aria-hidden="true" />
      <p>{text}</p>
      {(state === "on" || state === "off") && (
        <button className={state === "on" ? ui.btnGhost : ui.btn} onClick={toggle} disabled={busy}>
          {state === "on" ? "Turn off" : busy ? "Turning on…" : "Remind me"}
        </button>
      )}
    </div>
  );
};

export default Reminders;
