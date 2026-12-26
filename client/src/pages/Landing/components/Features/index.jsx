import { LuBookOpen, LuBot, LuChartColumn, LuRepeat, LuTarget, LuWallet } from "react-icons/lu";
import styles from "./Features.module.css";

const features = [
  {
    icon: LuTarget,
    title: "Goals",
    description: "Seven categories from academics to health, each goal with its own roadmap, milestones and notes.",
  },
  {
    icon: LuRepeat,
    title: "Habits",
    description: "Set a weekly target, tick each day, and watch your current and best streak.",
  },
  {
    icon: LuWallet,
    title: "Finance",
    description: "Log income and expenses, set a monthly budget, and see which category takes the most.",
  },
  {
    icon: LuBookOpen,
    title: "Journal",
    description: "Write about your day, record your mood, and find old entries by tag or text.",
  },
  {
    icon: LuBot,
    title: "Coach",
    description: "Ask what to do next. Answers come from your own goals, habits, spending and mood.",
  },
  {
    icon: LuChartColumn,
    title: "Analytics",
    description: "Compare missions, habits, mood and spending over the last 7, 30 or 90 days.",
  },
];

const Features = () => (
  <section id="modules" className={styles.features}>
    <h2>Six modules that share your data</h2>

    <ul className={styles.grid}>
      {features.map(({ icon: Icon, title, description }) => (
        <li key={title}>
          <Icon />
          <h3>{title}</h3>
          <p>{description}</p>
        </li>
      ))}
    </ul>
  </section>
);

export default Features;
