import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signup } from "../../../services/authService";
import ui from "../../../components/ui/ui.module.css";
import Logo from "../../../components/ui/Logo";
import styles from "../shared/Auth.module.css";
import GoogleButton from "../shared/GoogleButton";
import PasswordField from "../shared/PasswordField";
import { passwordStrength, startSession } from "../shared/session";

// Signup: Google first; email and password below (show/hide, strength hint).
const Signup = () => {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [google, setGoogle] = useState(true);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (passwordStrength(password).level === 0) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    try {
      setLoading(true);
      startSession(await signup({ name: name.trim(), email: email.trim(), password }), navigate);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <Link to="/" className={styles.brand}>
          <Logo size={32} /> MissionOS
        </Link>
        <h1 className={styles.title}>Create your account</h1>
        <p className={styles.subtitle}>A clear plan for today, for every goal.</p>

        <GoogleButton onError={setError} onReady={setGoogle} />
        {google && <div className={styles.divider}>or with email</div>}

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="signup-name">Name</label>
            <input
              id="signup-name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="signup-email">Email</label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <PasswordField value={password} onChange={setPassword} isNew />

          {error && (
            <p className={ui.error} role="alert">
              {error}
            </p>
          )}

          <button className={`${ui.btn} ${styles.submit}`} type="submit" disabled={loading}>
            {loading ? "Creating your account…" : "Create account"}
          </button>
        </form>

        <p className={styles.footer}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </main>
  );
};

export default Signup;
