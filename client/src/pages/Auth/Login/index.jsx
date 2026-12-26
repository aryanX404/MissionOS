import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { login } from "../../../services/authService";
import { STORAGE_KEYS } from "../../../utils/storage";
import styles from "../Auth.module.css";
import ui from "../../../components/ui/ui.module.css";
import CyberButton from "../../../components/ui/CyberButton";

const Login = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,

      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);
      const data = await login(formData);
      
      localStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user));

      if (data.user.isSetupCompleted) {
        navigate("/dashboard");
      } else {
        navigate("/setup");
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <Link to="/" className={styles.brand}>
          MissionOS
        </Link>

        <h1>Welcome back</h1>

        <p className={styles.subtitle}>Log in to continue your mission.</p>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="email">Email</label>

            <input
              id="email"
              className={ui.input}
              type="email"
              name="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={handleChange}
            />
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="password">Password</label>

            <input
              id="password"
              className={ui.input}
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          {error && <p className={ui.error}>{error}</p>}

          <CyberButton type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Log in"}
          </CyberButton>
        </form>

        <p className={styles.footerText}>
          Don't have an account?{" "}
          <Link to="/signup">Create account</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
