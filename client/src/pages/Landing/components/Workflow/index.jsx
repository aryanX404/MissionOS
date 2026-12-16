import styles from "./Workflow.module.css";
import page from "../../Landing.module.css";

const steps = [
  { title: "Add a goal", text: "A career, an exam, a race or a language, with a deadline and the hours you have each day." },
  { title: "Get today's plan", text: "At 6 AM MissionOS writes 2–4 specific tasks for each goal, from its roadmap." },
  { title: "Tick, skip or add", text: "Do what you can. Skip what doesn't fit today, or add your own tasks." },
  { title: "It adapts", text: "Missed tasks come back smaller; the plan adapts to what you did." },
];

const Workflow = () => (
  <section className={`${page.section} ${styles.workflow}`} aria-labelledby="how-it-works">
    <div className={page.container}>
      <h2 id="how-it-works" className={page.sectionTitle}>
        How MissionOS works
      </h2>
      <p className={page.sectionIntro}>A short daily loop: plan, do, adjust.</p>

      <ol className={styles.grid}>
        {steps.map((step, i) => (
          <li key={step.title} className={styles.step}>
            <span className={`num ${styles.number}`}>{String(i + 1).padStart(2, "0")}</span>
            <h3 className={styles.title}>{step.title}</h3>
            <p className={styles.text}>{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

export default Workflow;
