import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import { X } from "lucide-react";
import styles from "./Sidebar.module.css";
import { menu } from "../../../constants/sidebar";
import useAIStatus from "../../../hooks/useAIStatus";

// On small screens the sidebar is a drawer controlled by `isOpen`.
// On large screens it is always visible and `isOpen` has no effect.
const Sidebar = ({ isOpen, onClose }) => {
  const aiStatus = useAIStatus();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  return (
    <>
      {isOpen && <div className={styles.backdrop} onClick={onClose} />}

      <aside className={`${styles.sidebar} ${isOpen ? styles.open : ""}`}>
        <div className={styles.top}>
          <Link to="/dashboard" className={styles.logo}>
            MissionOS
          </Link>
          <button className={styles.close} onClick={onClose} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <nav className={styles.menu} aria-label="Main">
          {menu.map((item) => {
            const Icon = item.icon;

            // NavLink also stays active on child pages: "/goals/123" -> Goals.
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) => (isActive ? `${styles.item} ${styles.active}` : styles.item)}
              >
                <Icon />
                <span>{item.title}</span>
              </NavLink>
            );
          })}
        </nav>

        <p className={styles.footer}>
          <span className={aiStatus ? styles.dot : styles.dotOff} />
          {!aiStatus
            ? "Connecting to server"
            : aiStatus.provider === "openai"
              ? `AI: ${aiStatus.model}`
              : "Offline planner"}
        </p>
      </aside>
    </>
  );
};

export default Sidebar;
