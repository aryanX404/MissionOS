import { Link } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import styles from "./Navbar.module.css";
import page from "../../Landing.module.css";
import ui from "../../../../components/ui/ui.module.css";
import useTheme from "../../../../hooks/useTheme";

const Navbar = () => {
  const { theme, setChoice } = useTheme();
  const next = theme === "dark" ? "light" : "dark";

  return (
    <header className={styles.navbar}>
      <div className={`${page.container} ${styles.inner}`}>
        <Link to="/" className={styles.logo} aria-label="MissionOS home">
          <span className={styles.mark} aria-hidden="true">
            M
          </span>
          MissionOS
        </Link>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setChoice(next)}
            aria-label={`Switch to ${next} mode`}
            title={`Switch to ${next} mode`}
          >
            {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          <Link to="/login" className={`${ui.btnGhost} ${styles.login}`}>
            Log in
          </Link>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
