import { useSearchParams } from "react-router-dom";

import AppShell from "../../layouts/AppShell";

import styles from "./Goals.module.css";

import GoalTabs from "./components/GoalTabs";
import GoalSection from "./sections/GoalSection";
import { getCategory } from "../../constants/goals";

const Goals = () => {
  // The selected tab lives in the URL (?tab=career), so the browser's
  // back button returns to the same tab after opening a goal.
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = getCategory(searchParams.get("tab")).id;

  const setSelected = (id) => setSearchParams({ tab: id }, { replace: true });

  return (
    <AppShell>
      <div className={styles.workspace}>
        <GoalTabs selected={selected} setSelected={setSelected} />

        {/* key resets the section's state when the tab changes */}
        <section className={styles.content}>
          <GoalSection key={selected} category={selected} />
        </section>
      </div>
    </AppShell>
  );
};

export default Goals;
