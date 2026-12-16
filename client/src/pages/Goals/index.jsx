import AppShell from "../../layouts/AppShell";
import GoalSection from "./sections/GoalSection";

// One list of all goals. (Category tabs, components/GoalTabs, are hidden for now.)
const Goals = () => (
  <AppShell>
    <GoalSection />
  </AppShell>
);

export default Goals;
