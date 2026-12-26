import { NavLink } from "react-router-dom";
import styles from "./Sidebar.module.css";
import { menu } from "../../../constants/sidebar";
import useUser from "../../../hooks/useUser";
import Logo from "../../ui/Logo";
import { isStudent } from "../../../utils/college";

// Left column on desktop, bottom tab bar on tablet and phone.
const Sidebar = () => {
  const student = isStudent(useUser());
  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <Logo size={32} />
        <span className={styles.name}>MissionOS</span>
      </div>

      <nav className={styles.menu} aria-label="Main">
        {menu.filter((item) => student || !item.studentsOnly).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => [styles.item, isActive && styles.active, item.sideOnly && styles.sideOnly].filter(Boolean).join(" ")}
            >
              <span className={styles.icon}>
                <Icon aria-hidden="true" />
              </span>
              <span>{item.title}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
};

export default Sidebar;
