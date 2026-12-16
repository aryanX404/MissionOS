import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import Modal from "../../components/ui/Modal";
import ui from "../../components/ui/ui.module.css";
import styles from "./Settings.module.css";
import useTheme from "../../hooks/useTheme";
import { getMe, updateProfile, changePassword, deleteAccount } from "../../services/userService";
import { getAIStatus } from "../../services/aiService";
import { clearSession, getStoredUser } from "../../utils/storage";

// Small helper component: shows a success or error message under a form.
const Feedback = ({ status }) =>
  status ? <p className={status.ok ? styles.success : ui.error}>{status.message}</p> : null;

const Settings = () => {
  const navigate = useNavigate();
  const { choice: themeChoice, setChoice: setTheme } = useTheme();
  const [user, setUser] = useState(getStoredUser());

  const [profile, setProfile] = useState({ name: user?.name || "" });
  const [profileStatus, setProfileStatus] = useState(null);

  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [passwordStatus, setPasswordStatus] = useState(null);

  const [aiLabel, setAiLabel] = useState("");
  const [savingMidday, setSavingMidday] = useState(false);

  const [showDelete, setShowDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");

  // Load fresh data from the server (localStorage may be out of date).
  useEffect(() => {
    getMe()
      .then((fresh) => {
        setUser(fresh);
        setProfile({ name: fresh.name });
      })
      .catch(() => {});
    getAIStatus()
      .then((status) => setAiLabel(status.label))
      .catch(() => {});
  }, []);

  const toggleMidday = async () => {
    const next = !user?.middayCheckIn;
    setUser((u) => ({ ...u, middayCheckIn: next }));
    try {
      setSavingMidday(true);
      setUser(await updateProfile({ middayCheckIn: next }));
    } catch {
      setUser((u) => ({ ...u, middayCheckIn: !next }));
    } finally {
      setSavingMidday(false);
    }
  };

  const handleProfile = async (e) => {
    e.preventDefault();
    try {
      const updated = await updateProfile(profile);
      setUser(updated);
      setProfileStatus({ ok: true, message: "Saved." });
    } catch (err) {
      setProfileStatus({ ok: false, message: err.message });
    }
  };

  const handlePassword = async (e) => {
    e.preventDefault();
    if (passwords.next !== passwords.confirm) {
      setPasswordStatus({ ok: false, message: "New passwords don't match." });
      return;
    }
    try {
      await changePassword(passwords.current, passwords.next);
      setPasswords({ current: "", next: "", confirm: "" });
      setPasswordStatus({ ok: true, message: "Password changed." });
    } catch (err) {
      setPasswordStatus({ ok: false, message: err.message });
    }
  };

  const handleDelete = async (e) => {
    e.preventDefault();
    try {
      await deleteAccount(deletePassword);
      clearSession();
      navigate("/", { replace: true });
    } catch (err) {
      setDeleteError(err.message);
    }
  };

  const logout = () => {
    clearSession();
    navigate("/", { replace: true });
  };

  return (
    <AppShell>
      <PageHeader title="Settings" />

      <div className={styles.layout}>
        <form className={`${ui.card} ${ui.form}`} onSubmit={handleProfile}>
          <h2 className={ui.cardTitle}>Profile</h2>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="settings-name">Name</label>
            <input
              id="settings-name"
              className={ui.input}
              value={profile.name}
              onChange={(e) => setProfile({ name: e.target.value })}
            />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="settings-email">Email</label>
            <input id="settings-email" className={ui.input} value={user?.email || ""} disabled />
          </div>

          <Feedback status={profileStatus} />

          <button className={`${ui.btn} ${styles.fit}`} type="submit">
            Save
          </button>
        </form>

        <div className={ui.card}>
          <h2 className={ui.cardTitle}>Theme</h2>
          <div className={styles.segment} role="radiogroup" aria-label="Theme">
            {["light", "dark", "system"].map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={themeChoice === option}
                className={themeChoice === option ? `${styles.option} ${styles.selected}` : styles.option}
                onClick={() => setTheme(option)}
              >
                {option[0].toUpperCase() + option.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className={ui.card}>
          <h2 className={ui.cardTitle}>Daily plan</h2>
          {aiLabel && <p className={styles.aiLine}>AI: {aiLabel}</p>}
          <div className={styles.toggleRow}>
            <span className={styles.toggleText}>
              <span id="midday-label">Midday check-in</span>
              <span className={styles.hint}>After 1 PM, suggests a lighter afternoon if the day is running behind. Nothing changes until you tap Apply.</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(user?.middayCheckIn)}
              aria-labelledby="midday-label"
              className={user?.middayCheckIn ? `${styles.switch} ${styles.switchOn}` : styles.switch}
              onClick={toggleMidday}
              disabled={savingMidday}
            >
              <span className={styles.knob} />
            </button>
          </div>
        </div>

        <form className={`${ui.card} ${ui.form}`} onSubmit={handlePassword}>
          <h2 className={ui.cardTitle}>Change password</h2>

          <input
            className={ui.input}
            type="password"
            placeholder="Current password"
            aria-label="Current password"
            value={passwords.current}
            onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
            autoComplete="current-password"
          />
          <input
            className={ui.input}
            type="password"
            placeholder="New password (6+ characters)"
            aria-label="New password"
            value={passwords.next}
            onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
            autoComplete="new-password"
          />
          <input
            className={ui.input}
            type="password"
            placeholder="Confirm new password"
            aria-label="Confirm new password"
            value={passwords.confirm}
            onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
            autoComplete="new-password"
          />

          <Feedback status={passwordStatus} />

          <button
            className={`${ui.btnGhost} ${styles.fit}`}
            type="submit"
            disabled={!passwords.current || !passwords.next}
          >
            Change password
          </button>
        </form>

        <div className={ui.card}>
          <h2 className={ui.cardTitle}>Account</h2>
          <div className={styles.buttons}>
            <button className={ui.btnGhost} onClick={logout}>
              Log out
            </button>
            <button className={ui.btnDanger} onClick={() => setShowDelete(true)}>
              Delete account
            </button>
          </div>
        </div>
      </div>

      <Modal isOpen={showDelete} title="Delete account" onClose={() => setShowDelete(false)}>
        <form className={ui.form} onSubmit={handleDelete}>
          <p className={ui.secondary}>Everything will be deleted. Enter your password to confirm.</p>
          <input
            className={ui.input}
            type="password"
            placeholder="Password"
            aria-label="Password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            autoFocus
          />
          {deleteError && <p className={ui.error}>{deleteError}</p>}
          <button className={ui.btnDanger} type="submit" disabled={!deletePassword}>
            Delete everything
          </button>
        </form>
      </Modal>
    </AppShell>
  );
};

export default Settings;
