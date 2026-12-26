import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./Header.module.css";
import { clearSession, getStoredUser } from "../../../utils/storage";
import { menu } from "../../../constants/sidebar";
import { LogOut, Menu, Search, UserRound } from "lucide-react";
import ConfirmModal from "../../../components/ui/ConfirmModal";

const Header = ({ onMenu }) => {
  const navigate = useNavigate();
  const [now, setNow] = useState(new Date());
  const [showLogout, setShowLogout] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const user = getStoredUser();
  const firstName = user?.name?.split(" ")[0] || "User";
  const date = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  const handleLogout = () => {
    setShowLogout(false);
    clearSession();
    navigate("/", { replace: true });
  };

  // Quick navigation: type "hab" + Enter to jump to Habits.
  const handleSearch = (e) => {
    e.preventDefault();
    const text = query.trim().toLowerCase();
    if (!text) return;

    const match = menu.find((item) => item.title.toLowerCase().includes(text));
    if (match) {
      navigate(match.path);
      setQuery("");
    }
  };

  return (
    <>
      <header className={styles.header}>
        <button className={styles.menu} onClick={onMenu} aria-label="Open menu">
          <Menu size={20} />
        </button>

        <form className={styles.search} onSubmit={handleSearch}>
          <Search size={16} />
          <input
            type="text"
            placeholder="Jump to a page"
            aria-label="Jump to a page"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            list="missionos-pages"
          />
          <datalist id="missionos-pages">
            {menu.map((item) => (
              <option key={item.path} value={item.title} />
            ))}
          </datalist>
        </form>

        <div className={styles.right}>
          <time className={styles.time}>
            <span>{date}</span> {time}
          </time>
          <button className={styles.profile} onClick={() => navigate("/settings")} title="Settings">
            <UserRound size={16} />
            <span>{firstName}</span>
          </button>
          <button
            className={styles.logout}
            onClick={() => setShowLogout(true)}
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <ConfirmModal
        isOpen={showLogout}
        title="Log out?"
        message="You can sign back in at any time. Your data stays saved."
        confirmText="Log out"
        tone="accent"
        onConfirm={handleLogout}
        onCancel={() => setShowLogout(false)}
      />
    </>
  );
};

export default Header;
