import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { passwordStrength } from "./session";
import styles from "./Auth.module.css";

// A password input with show/hide, and (for new passwords) a strength hint.
const PasswordField = ({ label = "Password", value, onChange, isNew = false, autoComplete }) => {
  const id = useId();
  const [shown, setShown] = useState(false);
  const strength = isNew ? passwordStrength(value) : null;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.passwordRow}>
        <input
          id={id}
          type={shown ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete || (isNew ? "new-password" : "current-password")}
          aria-describedby={strength ? `${id}-hint` : undefined}
          required
        />
        <button
          type="button"
          className={styles.eye}
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
        >
          {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
      {strength && (
        <div id={`${id}-hint`} className={styles.strength} aria-live="polite">
          <div className={styles.meter} aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span key={n} className={strength.level >= n ? styles[`m${strength.level}`] : ""} />
            ))}
          </div>
          <span>{strength.label}</span>
        </div>
      )}
    </div>
  );
};

export default PasswordField;
