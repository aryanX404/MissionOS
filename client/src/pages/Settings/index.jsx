// Settings: grouped rows. A row opens a small form (a bottom sheet on phones);
// switches and the theme change right away.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, BriefcaseBusiness, Clock, KeyRound, LogOut, Mail, MessageCircle, Sparkles, SunMedium, Target, Trash2, UserRound, Zap } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import Modal from "../../components/ui/Modal";
import PushSwitch from "../../components/notifications/PushSwitch";
import ui from "../../components/ui/ui.module.css";
import styles from "./Settings.module.css";
import { Group, Row, SwitchRow } from "./parts";
import PasswordForm from "./PasswordForm";
import DeleteForm from "./DeleteForm";
import useTheme from "../../hooks/useTheme";
import { getMe, updateProfile } from "../../services/userService";
import { getAIStatus } from "../../services/aiService";
import { clearSession, getStoredUser } from "../../utils/storage";
import { showToast } from "../../utils/toast";
import { CallMeQuestion, FocusQuestions, RoleQuestions, TimeQuestions } from "../../components/profile/ProfileQuestions";
import { BEST_TIMES, MINUTES, ROLES, labelFor } from "../../components/profile/options";

const roleOf = (p) => {
  const details = [
    (p.role === "student" || p.role === "both") && p.studyLevel,
    (p.role === "professional" || p.role === "both") && [p.field, p.experience].filter(Boolean).join(", "),
  ];
  return [labelFor(ROLES, p.role), ...details].filter(Boolean).join(", ");
};

const timeOf = (p) =>
  [
    p.weekdayMinutes != null && `${labelFor(MINUTES, p.weekdayMinutes)} on weekdays`,
    p.weekendMinutes != null && `${labelFor(MINUTES, p.weekendMinutes)} at weekends`,
    p.bestTime && `best in the ${labelFor(BEST_TIMES, p.bestTime).toLowerCase()}`.replace("in the late night", "late at night"),
  ]
    .filter(Boolean)
    .join(", ")
    .replace(/^./, (c) => c.toUpperCase());

const firstNameOf = (user) => user?.name?.trim().split(/\s+/)[0] || "";

// "Boss Aryan": how messages address the user.
const callOf = (user) => {
  const word = user?.profile?.callMe || "boss";
  const first = firstNameOf(user);
  return word === "name" ? first : `${word[0].toUpperCase()}${word.slice(1)} ${first}`.trim();
};

const TITLES = {
  name: "Your name",
  role: "What you do",
  time: "Your time",
  focus: "Your focus",
  callMe: "What to call you",
  password: "Password",
  remove: "Delete account",
};

// The forms that edit the profile: { name, profile, focusAreas }.
const ProfileForm = ({ part, user, onSaved }) => {
  const [form, setForm] = useState({ name: user?.name || "", profile: { ...(user?.profile || {}) }, focusAreas: [...(user?.focusAreas || [])] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const setProfile = (profile) => setForm((f) => ({ ...f, profile }));

  const submit = async (e) => {
    e.preventDefault();
    const { name, profile, focusAreas } = form;
    const updates = { name: { name: name.trim() }, focus: { focusAreas } }[part] || { profile };
    try {
      setSaving(true);
      onSaved(await updateProfile(updates));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form className={ui.form} onSubmit={submit}>
      {part === "name" && (
        <input className={ui.input} aria-label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" autoFocus />
      )}
      {part === "role" && <RoleQuestions profile={form.profile} onChange={setProfile} />}
      {part === "time" && <TimeQuestions profile={form.profile} onChange={setProfile} />}
      {part === "focus" && <FocusQuestions focusAreas={form.focusAreas} onChange={(focusAreas) => setForm((f) => ({ ...f, focusAreas }))} />}
      {part === "callMe" && <CallMeQuestion profile={form.profile} onChange={setProfile} />}
      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}
      <button className={ui.btn} type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </button>
    </form>
  );
};

const Settings = () => {
  const navigate = useNavigate();
  const { choice: themeChoice, setChoice: setTheme } = useTheme();
  const [user, setUser] = useState(getStoredUser());
  const [aiLabel, setAiLabel] = useState("");
  const [open, setOpen] = useState(null); // a key of TITLES
  const [saving, setSaving] = useState(false);

  // Load fresh data from the server (localStorage may be out of date).
  useEffect(() => {
    getMe()
      .then(setUser)
      .catch(() => {});
    getAIStatus()
      .then((status) => setAiLabel(status.label))
      .catch(() => {});
  }, []);

  const profile = user?.profile || {};
  const notifications = { plan: true, nudge: true, ...(user?.notifications || {}) };
  const hasPassword = user?.hasPassword !== false;
  const close = () => setOpen(null);

  // A switch changes at once and goes back if saving fails.
  const flip = async (updates) => {
    const before = user;
    setUser((u) => ({ ...u, ...updates }));
    try {
      setSaving(true);
      setUser(await updateProfile(updates));
    } catch (err) {
      setUser(before);
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const leave = () => {
    clearSession();
    navigate("/", { replace: true });
  };

  return (
    <AppShell>
      <PageHeader title="Settings" />

      <div className={styles.layout}>
        <div className={styles.column}>
          <section className={styles.identity} aria-label="Your account">
            <span className={styles.avatar} aria-hidden="true">
              {(user?.name || "?").trim()[0]?.toUpperCase()}
            </span>
            <span className={styles.who}>
              <strong>{user?.name}</strong>
              <span>{user?.email}</span>
            </span>
          </section>

          <Group title="About you">
            <Row icon={BriefcaseBusiness} label="What you do" value={roleOf(profile) || "Not set"} onClick={() => setOpen("role")} />
            <Row icon={Clock} label="Your time" value={timeOf(profile) || "Not set"} onClick={() => setOpen("time")} />
            <Row icon={Target} label="Your focus" value={user?.focusAreas?.join(", ") || "Not set"} onClick={() => setOpen("focus")} />
          </Group>

          <Group title="Appearance">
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
          </Group>
        </div>

        <div className={styles.column}>
          <Group title="Plan and notifications">
            <div className={styles.device}>
              <PushSwitch />
            </div>
            <SwitchRow
              icon={Bell}
              label="Morning plan"
              hint="A message when today's plan is ready."
              on={notifications.plan}
              onChange={(plan) => flip({ notifications: { ...notifications, plan } })}
              disabled={saving}
            />
            <SwitchRow
              icon={Zap}
              label="Nudge when I'm skipping"
              hint="A firm push when too many tasks are skipped."
              on={notifications.nudge}
              onChange={(nudge) => flip({ notifications: { ...notifications, nudge } })}
              disabled={saving}
            />
            <SwitchRow
              icon={SunMedium}
              label="Midday check-in"
              hint="After 1 PM, suggests a lighter afternoon if you're behind."
              on={Boolean(user?.middayCheckIn)}
              onChange={(middayCheckIn) => flip({ middayCheckIn })}
              disabled={saving}
            />
            <Row icon={MessageCircle} label="Messages call you" value={callOf(user)} onClick={() => setOpen("callMe")} />
            {aiLabel && <Row icon={Sparkles} label="Plans are made by" value={aiLabel} />}
          </Group>

          <Group title="Account">
            <Row icon={UserRound} label="Name" value={user?.name} onClick={() => setOpen("name")} />
            <Row icon={Mail} label="Email" value={user?.googleLinked ? `${user.email}, linked to Google` : user?.email} />
            <Row icon={KeyRound} label={hasPassword ? "Change password" : "Set a password"} onClick={() => setOpen("password")} />
            <Row icon={LogOut} label="Log out" plain onClick={leave} />
            <Row icon={Trash2} label="Delete account" danger onClick={() => setOpen("remove")} />
          </Group>
        </div>
      </div>

      <Modal isOpen={Boolean(open)} title={TITLES[open] || ""} onClose={close} width={480}>
        {open === "password" && (
          <PasswordForm
            hasPassword={hasPassword}
            onDone={() => {
              setUser((u) => ({ ...u, hasPassword: true }));
              close();
              showToast(hasPassword ? "Password changed." : "Password set.");
            }}
          />
        )}
        {open === "remove" && <DeleteForm hasPassword={hasPassword} email={user?.email} onDeleted={leave} />}
        {["name", "role", "time", "focus", "callMe"].includes(open) && (
          <ProfileForm
            key={open}
            part={open}
            user={user}
            onSaved={(fresh) => {
              setUser(fresh);
              close();
              showToast("Saved.");
            }}
          />
        )}
      </Modal>
    </AppShell>
  );
};

export default Settings;
