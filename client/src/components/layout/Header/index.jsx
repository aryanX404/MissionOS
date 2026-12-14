import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./Header.module.css";
import { clearSession, getStoredUser } from "../../../utils/storage";
import { menu } from "../../../constants/sidebar";
import { Search, UserRound, Power } from "lucide-react";
import ConfirmModal from "../../../components/ui/ConfirmModal";

const Header = () => {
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
  const hour = now.getHours();
  let greeting;

  if (hour >= 5 && hour < 12) greeting = "Good Morning";
  else if (hour >= 12 && hour < 17) greeting = "Good Afternoon";
  else if (hour >= 17 && hour < 21) greeting = "Good Evening";
  else greeting = "Good Night";

  const date = now.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const time = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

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
        <div className={styles.left}>
          <h1>
            {greeting}, <span>{firstName}</span>
          </h1>
          <p>{date}</p>
        </div>

        <div className={styles.middle}>
          <form className={styles.search} onSubmit={handleSearch}>
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="Jump to a page"
              type="text"
              placeholder="Jump to... (habits, finance, coach)"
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
        </div>
        <div className={styles.right}>
          <div className={styles.time}>{time}</div>
          <button className={styles.profile} onClick={() => navigate("/settings")} title="Settings">
            <UserRound size={16} />
            <span>{firstName}</span>
          </button>
          <button className={styles.logout} onClick={() => setShowLogout(true)} aria-label="Log out" title="Log out">
            <Power size={18} />
          </button>
        </div>
      </header>

      <ConfirmModal
        isOpen={showLogout}
        title="Logout"
        message="Are you sure you want to end your MissionOS session?"
        confirmText="Logout"
        cancelText="Cancel"
        onConfirm={handleLogout}
        onCancel={() => setShowLogout(false)}
      />
    </>
  );
};

export default Header;
