import { useState } from "react";
import styles from "./AppShell.module.css";

import Header from "../../components/layout/Header";
import Sidebar from "../../components/layout/Sidebar";

const AppShell = ({ children }) => {
  // Only used on small screens, where the sidebar becomes a drawer.
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={styles.shell}>
      <Sidebar isOpen={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className={styles.main}>
        <Header onMenu={() => setMenuOpen(true)} />

        <main className={styles.content}>
          <div className={styles.inner}>{children}</div>
        </main>
      </div>
    </div>
  );
};

export default AppShell;
