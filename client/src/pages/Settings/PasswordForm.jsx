import { useState } from "react";
import ui from "../../components/ui/ui.module.css";
import { changePassword } from "../../services/userService";

const FIELDS = [
  ["current", "Current password", "current-password"],
  ["next", "New password (8 or more characters)", "new-password"],
  ["confirm", "New password again", "new-password"],
];

// Change the password, or set a first one for a Google account.
const PasswordForm = ({ hasPassword, onDone }) => {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (form.next !== form.confirm) {
      setError("The new passwords don't match.");
      return;
    }
    try {
      setSaving(true);
      await changePassword(form.current, form.next);
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form className={ui.form} onSubmit={submit}>
      {!hasPassword && <p className={ui.secondary}>You sign in with Google. A password lets you log in with your email too.</p>}
      {FIELDS.filter(([key]) => hasPassword || key !== "current").map(([key, label, autoComplete]) => (
        <div key={key} className={ui.field}>
          <label className={ui.label} htmlFor={`password-${key}`}>
            {label}
          </label>
          <input
            id={`password-${key}`}
            className={ui.input}
            type="password"
            required
            minLength={key === "current" ? undefined : 8}
            value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            autoComplete={autoComplete}
          />
        </div>
      ))}
      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}
      <button className={ui.btn} type="submit" disabled={saving}>
        {hasPassword ? "Change password" : "Set password"}
      </button>
    </form>
  );
};

export default PasswordForm;
