import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../../../services/authService";
import ui from "../../../components/ui/ui.module.css";
import Logo from "../../../components/ui/Logo";
import styles from "../shared/Auth.module.css";
import GoogleButton from "../shared/GoogleButton";
import PasswordField from "../shared/PasswordField";
import { startSession } from "../shared/session";

const Login = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [google, setGoogle] = useState(true);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setLoading(true);
      startSession(await login({ email, password }), navigate);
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
        <h1 className={styles.title}>Welcome back</h1>
        <p className={styles.subtitle}>Log in to see today&apos;s plan.</p>

        <GoogleButton onError={setError} onReady={setGoogle} />
        {google && <div className={styles.divider}>or with email</div>}

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <PasswordField value={password} onChange={setPassword} />

          {error && (
            <p className={ui.error} role="alert">
              {error}
            </p>
          )}

          <button className={`${ui.btn} ${styles.submit}`} type="submit" disabled={loading}>
            {loading ? "Logging in…" : "Log in"}
          </button>
        </form>

        <p className={styles.footer}>
          New here? <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </main>
  );
};

export default Login;
