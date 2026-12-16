import { NavLink } from "react-router-dom";
import styles from "./Sidebar.module.css";
import { menu } from "../../../constants/sidebar";

// Left column on desktop, bottom tab bar on tablet and phone.
const Sidebar = () => (
  <aside className={styles.sidebar}>
    <div className={styles.logo}>
      <span className={styles.mark} aria-hidden="true">M</span>
      <span className={styles.name}>MissionOS</span>
    </div>

    <nav className={styles.menu} aria-label="Main">
      {menu.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => (isActive ? `${styles.item} ${styles.active}` : styles.item)}
          >
            <Icon aria-hidden="true" />
            <span>{item.title}</span>
          </NavLink>
        );
      })}
    </nav>
  </aside>
);

export default Sidebar;
