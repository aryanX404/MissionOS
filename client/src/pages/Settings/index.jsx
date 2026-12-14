import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import Modal from "../../components/ui/Modal";
import ui from "../../components/ui/ui.module.css";
import styles from "./Settings.module.css";
import useAIStatus from "../../hooks/useAIStatus";
import { getMe, updateProfile, changePassword, deleteAccount } from "../../services/userService";
import { clearSession, getStoredUser } from "../../utils/storage";
import { CURRENCIES } from "../../utils/format";
import { FOCUS_AREAS } from "../../constants/focusAreas";

// Small helper component: shows a success or error message under a form.
const Feedback = ({ status }) =>
  status ? <p className={status.ok ? styles.success : ui.error}>{status.message}</p> : null;

const Settings = () => {
  const navigate = useNavigate();
  const aiStatus = useAIStatus();
  const [user, setUser] = useState(getStoredUser());

  const [profile, setProfile] = useState({
    name: user?.name || "",
    focusAreas: user?.focusAreas || [],
    currency: user?.currency || "INR",
    monthlyBudget: user?.monthlyBudget || 0,
  });
  const [profileStatus, setProfileStatus] = useState(null);

  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [passwordStatus, setPasswordStatus] = useState(null);

  const [showDelete, setShowDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");

  // Load fresh data from the server (localStorage may be out of date).
  useEffect(() => {
    getMe()
      .then((fresh) => {
        setUser(fresh);
        setProfile({
          name: fresh.name,
          focusAreas: fresh.focusAreas,
          currency: fresh.currency,
          monthlyBudget: fresh.monthlyBudget,
        });
      })
      .catch(() => {});
  }, []);

  const toggleFocus = (area) =>
    setProfile((prev) => ({
      ...prev,
      focusAreas: prev.focusAreas.includes(area)
        ? prev.focusAreas.filter((a) => a !== area)
        : [...prev.focusAreas, area],
    }));

  const handleProfile = async (e) => {
    e.preventDefault();
    try {
      const updated = await updateProfile({ ...profile, monthlyBudget: Number(profile.monthlyBudget) });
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
      <PageHeader title="Settings" subtitle="Your profile, preferences and account." />

      <div className={styles.layout}>
        {/* Profile + preferences */}
        <form className={`${ui.card} ${ui.form}`} onSubmit={handleProfile}>
          <h3 className={ui.cardTitle}>PROFILE</h3>

          <div className={ui.row}>
            <div className={ui.field}>
              <label className={ui.label}>Name</label>
              <input
                className={ui.input}
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label}>Email</label>
              <input className={ui.input} value={user?.email || ""} disabled />
            </div>
          </div>

          <div className={ui.field}>
            <label className={ui.label}>Focus areas</label>
            <div className={ui.row}>
              {FOCUS_AREAS.map((area) => (
                <button
                  type="button"
                  key={area}
                  className={profile.focusAreas.includes(area) ? ui.pill : ui.pillMuted}
                  onClick={() => toggleFocus(area)}
                  style={{ cursor: "pointer" }}
                >
                  {area}
                </button>
              ))}
            </div>
          </div>

          <div className={ui.row}>
            <div className={ui.field}>
              <label className={ui.label}>Currency</label>
              <select
                className={ui.input}
                value={profile.currency}
                onChange={(e) => setProfile({ ...profile, currency: e.target.value })}
              >
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className={ui.field}>
              <label className={ui.label}>Monthly budget (0 = none)</label>
              <input
                className={ui.input}
                type="number"
                min="0"
                value={profile.monthlyBudget}
                onChange={(e) => setProfile({ ...profile, monthlyBudget: e.target.value })}
              />
            </div>
          </div>

          <Feedback status={profileStatus} />

          <button className={ui.btn} type="submit">
            Save Profile
          </button>
        </form>

        <div className={ui.stack}>
          {/* AI status */}
          <div className={ui.card}>
            <h3 className={ui.cardTitle}>
              AI ENGINE
              <span className={aiStatus?.provider === "openai" ? ui.pill : ui.pillMuted}>
                {aiStatus?.provider === "openai" ? "OpenAI" : "Offline"}
              </span>
            </h3>

            {aiStatus?.provider === "openai" ? (
              <p className={ui.secondary}>
                Roadmaps, daily missions and the coach use <strong>{aiStatus.model}</strong>. If a request
                fails, MissionOS falls back to the offline planner automatically.
              </p>
            ) : (
              <p className={ui.secondary}>
                MissionOS is using its built-in offline planner: free, instant, and based on templates for
                learning, exams, fitness, projects and career goals. To switch to OpenAI, set{" "}
                <code>OPENAI_API_KEY</code> in <code>server/.env</code> and restart the server.
              </p>
            )}
          </div>

          {/* Password */}
          <form className={`${ui.card} ${ui.form}`} onSubmit={handlePassword}>
            <h3 className={ui.cardTitle}>CHANGE PASSWORD</h3>

            <input
              className={ui.input}
              type="password"
              placeholder="Current password"
              value={passwords.current}
              onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
              autoComplete="current-password"
            />
            <input
              className={ui.input}
              type="password"
              placeholder="New password (min 6 characters)"
              value={passwords.next}
              onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
              autoComplete="new-password"
            />
            <input
              className={ui.input}
              type="password"
              placeholder="Confirm new password"
              value={passwords.confirm}
              onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
              autoComplete="new-password"
            />

            <Feedback status={passwordStatus} />

            <button className={ui.btnGhost} type="submit" disabled={!passwords.current || !passwords.next}>
              Update Password
            </button>
          </form>

          {/* Session + danger zone */}
          <div className={`${ui.card} ${styles.danger}`}>
            <h3 className={ui.cardTitle}>ACCOUNT</h3>
            <div className={ui.row}>
              <button className={ui.btnGhost} onClick={logout}>
                Log out
              </button>
              <button className={ui.btnDanger} onClick={() => setShowDelete(true)}>
                Delete account
              </button>
            </div>
          </div>
        </div>
      </div>

      <Modal isOpen={showDelete} title="Delete Account" onClose={() => setShowDelete(false)}>
        <form className={ui.form} onSubmit={handleDelete}>
          <p className={ui.secondary}>
            This permanently deletes your account and all goals, missions, habits, transactions, journal
            entries and coach messages. Type your password to confirm.
          </p>
          <input
            className={ui.input}
            type="password"
            placeholder="Password"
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
