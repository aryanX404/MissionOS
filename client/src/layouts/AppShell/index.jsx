import { useEffect } from "react";
import { useNavigationType } from "react-router-dom";
import styles from "./AppShell.module.css";

import Header from "../../components/layout/Header";
import Sidebar from "../../components/layout/Sidebar";

const AppShell = ({ children }) => {
  const navigation = useNavigationType();

  // A page you open starts at the top; going back keeps the browser's position.
  useEffect(() => {
    if (navigation !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
    // Only when the page appears, not on ?query changes within it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={styles.shell}>
      <Sidebar />

      <div className={styles.main}>
        <Header />

        <main className={styles.content}>
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppShell;
