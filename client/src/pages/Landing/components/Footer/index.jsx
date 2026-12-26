import { Link } from "react-router-dom";
import styles from "./Footer.module.css";

const Footer = () => (
  <footer className={styles.footer}>
    <div className={styles.brand}>
      <strong>MissionOS</strong>
      <span>Built by Aryan Kumar Singh, 2026</span>
    </div>

    <nav className={styles.links} aria-label="Footer">
      <a href="#workflow">How it works</a>
      <a href="#modules">Modules</a>
      <Link to="/signup">Create account</Link>
      <Link to="/login">Log in</Link>
      <a href="https://github.com/aryanX404/MissionOS" target="_blank" rel="noreferrer">
        GitHub
      </a>
    </nav>
  </footer>
);

export default Footer;
