import styles from "./Sidebar.module.css";

import { useNavigate, useLocation } from "react-router-dom";
import { menu } from "../../../constants/sidebar";
import useAIStatus from "../../../hooks/useAIStatus";



const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const aiStatus = useAIStatus();

  // "/goals/123" should still highlight "Goals".
  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <h1>
          MISSION <br />OS
        </h1>
        <p>Personal AI System</p>
      </div>

      <nav className={styles.menu} aria-label="Main">
        {menu.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              aria-current={isActive(item.path) ? "page" : undefined}
              title={item.title}
              className={
                isActive(item.path)
                  ? `${styles.item} ${styles.active}`
                  : styles.item
              }
            >
              <Icon aria-hidden="true" />

              <span>{item.title}</span>
            </button>
          );
        })}
      </nav>

      <div className={styles.footer}>
        <div className={styles.dot}></div>

        <div>
          <h4>SYSTEM ONLINE</h4>

          <p>
            {!aiStatus
              ? "Connecting..."
              : aiStatus.provider === "openai"
                ? `AI: ${aiStatus.model}`
                : "AI: offline planner"}
          </p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
