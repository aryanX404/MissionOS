import { Link } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import styles from "./Header.module.css";
import { getStoredUser } from "../../../utils/storage";
import useTheme from "../../../hooks/useTheme";

const greetingFor = (hour) => {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
};

// "ARYAN KUMAR SINGH" -> "Aryan"
const firstNameOf = (name) => {
  const first = name?.trim().split(/\s+/)[0];
  return first ? first[0].toUpperCase() + first.slice(1).toLowerCase() : "";
};

const Header = () => {
  const { theme, setChoice } = useTheme();
  const firstName = firstNameOf(getStoredUser()?.name);
  const greeting = greetingFor(new Date().getHours());
  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <header className={styles.header}>
      <p className={styles.greeting}>
        {greeting}
        {firstName && `, ${firstName}`}
      </p>
      <button
        type="button"
        className={styles.iconBtn}
        onClick={() => setChoice(nextTheme)}
        aria-label={`Switch to ${nextTheme} mode`}
        title={`Switch to ${nextTheme} mode`}
      >
        {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <Link className={styles.avatar} to="/settings" aria-label="Settings and account" title="Settings">
        {firstName[0] || "M"}
      </Link>
    </header>
  );
};

export default Header;
