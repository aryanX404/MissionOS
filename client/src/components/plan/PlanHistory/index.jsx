import { useEffect, useState } from "react";
import Modal from "../../ui/Modal";
import ui from "../../ui/ui.module.css";
import styles from "./PlanHistory.module.css";
import { getPlanVersions } from "../../../services/goalService";

const when = (iso) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// Every version of a goal's plan, newest first. Restore makes a new version
// (so a restore can be undone too).
// Mounted only while open.
const PlanHistory = ({ goalId, currentVersion, onClose, onRestore }) => {
  const [versions, setVersions] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    getPlanVersions(goalId)
      .then(setVersions)
      .catch((err) => setError(err.message));
  }, [goalId]);

  const restore = async (version) => {
    setBusy(version);
    try {
      await onRestore(version);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal isOpen title="Plan history" onClose={onClose} width={560}>
      {error && <p className={ui.error}>{error}</p>}
      {!versions && !error && <p className={ui.muted}>Loading…</p>}
      {versions && (
        <ol className={styles.list}>
          {versions.map((v) => (
            <li key={v.version} className={styles.version}>
              <div className={styles.head}>
                <span className={styles.name}>
                  {v.version === 0 ? "Before setup" : `Version ${v.version}`}
                  {v.version === currentVersion && <span className={styles.current}>Current</span>}
                </span>
                <span className={styles.when}>{when(v.createdAt)}</span>
              </div>
              <p className={styles.reason}>{v.reason}</p>
              {v.changes?.length > 0 && (
                <ul className={styles.changes}>
                  {v.changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              )}
              <p className={styles.milestones}>{v.milestones.map((m) => m.title).join(" → ")}</p>
              {v.version !== currentVersion && (
                <button className={ui.btnGhost} onClick={() => restore(v.version)} disabled={busy !== null}>
                  {busy === v.version ? "Restoring…" : "Restore this version"}
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
};

export default PlanHistory;
