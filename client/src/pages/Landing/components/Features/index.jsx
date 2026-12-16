import { LuBot, LuRepeat, LuSun, LuTarget } from "react-icons/lu";
import styles from "./Features.module.css";
import page from "../../Landing.module.css";

const features = [
  { icon: LuTarget, title: "Goals", text: "Say what success looks like, the deadline and how many hours a day you have. You get a roadmap in phases." },
  { icon: LuSun, title: "Daily plan", text: "2–4 concrete tasks per goal every morning. Progress moves with every task you finish." },
  { icon: LuRepeat, title: "Habits", text: "Small things you repeat. Tick them on Today and keep the streak going." },
  { icon: LuBot, title: "Coach", text: "Ask what to do next or how you're doing. It reads your goals, tasks and habits." },
];

const Features = () => (
  <section className={`${page.section} ${styles.features}`} aria-labelledby="modules">
    <div className={page.container}>
      <h2 id="modules" className={page.sectionTitle}>
        Everything you need to improve
      </h2>

      <ul className={styles.grid}>
        {features.map(({ icon: Icon, title, text }) => (
          <li key={title} className={styles.card}>
            <span className={styles.icon} aria-hidden="true">
              <Icon size={18} />
            </span>
            <h3 className={styles.title}>{title}</h3>
            <p className={styles.text}>{text}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default Features;
