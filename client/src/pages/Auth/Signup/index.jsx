import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { STORAGE_KEYS } from "../../../utils/storage";
import styles from "../Auth.module.css";
import ui from "../../../components/ui/ui.module.css";
import CyberButton from "../../../components/ui/CyberButton";
import { signup } from "../../../services/authService";

const Signup = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const data = await signup({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      });

      localStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user));

      navigate("/setup");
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

        <h1>Create account</h1>

        <p className={styles.subtitle}>Next, you'll add your first goals.</p>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="name">Full name</label>

            <input
              id="name"
              className={ui.input}
              type="text"
              name="name"
              autoComplete="name"
              required
              placeholder="Enter your name"
              value={formData.name}
              onChange={handleChange}
            />
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="email">Email</label>

            <input
              id="email"
              className={ui.input}
              type="email"
              name="email"
              autoComplete="email"
              required
              placeholder="Enter your email"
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
              autoComplete="new-password"
              required
              placeholder="Create a password"
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="confirmPassword">Confirm password</label>

            <input
              id="confirmPassword"
              className={ui.input}
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              required
              placeholder="Confirm password"
              value={formData.confirmPassword}
              onChange={handleChange}
            />
          </div>

          {error && <p className={ui.error}>{error}</p>}

          <CyberButton type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </CyberButton>
        </form>

        <p className={styles.footerText}>
          Already have an account?{" "}
          <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
