import { useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import styles from "../../../pages/Dashboard/Dashboard.module.css";
import ui from "../ui.module.css";
import { canPrompt, isIOS, isPhone, isStandalone, onInstallChange, promptInstall } from "../../../utils/install";
import { hasFlag, setFlag } from "../../../utils/flags";

const FLAG = "install-hint";

// Shown once, on phones, when the app isn't installed yet.
const InstallHint = () => {
  const promptReady = useSyncExternalStore(onInstallChange, canPrompt);
  const [hidden, setHidden] = useState(() => hasFlag(FLAG));

  const ios = isIOS();
  if (hidden || isStandalone() || !isPhone() || (!promptReady && !ios)) return null;

  const close = () => {
    setFlag(FLAG);
    setHidden(true);
  };

  return (
    <div className={styles.install} role="status">
      <span>
        {ios
          ? "Add MissionOS to your Home Screen: tap Share, then “Add to Home Screen”."
          : "Install MissionOS on your phone, so Today is one tap away (and works offline)."}
      </span>
      <span className={styles.installActions}>
        {!ios && (
          <button
            className={ui.btn}
            onClick={async () => {
              await promptInstall();
              close();
            }}
          >
            Install
          </button>
        )}
        <button className={styles.bannerClose} onClick={close} aria-label="Dismiss">
          <X size={16} aria-hidden="true" />
        </button>
      </span>
    </div>
  );
};

export default InstallHint;
