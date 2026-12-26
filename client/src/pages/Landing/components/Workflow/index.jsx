import { Link } from "react-router-dom";
import styles from "./Workflow.module.css";
import page from "../../Landing.module.css";
import ui from "../../../../components/ui/ui.module.css";

const steps = [
  ["Tell it your goal", "Where you are, where you want to be, and the time you have each day."],
  ["Get your roadmap", "Months, weeks and days, ready to follow. Change anything you like."],
  ["Tick off today", "Do the next task and tick it. Need a lighter day? Just say so."],
];

const Workflow = () => (
  <section className={page.section} aria-labelledby="how-to-start">
    <div className={`${page.container} ${styles.inner}`}>
      <div className={styles.lead}>
        <h2 id="how-to-start" className={page.sectionTitle}>
          What&apos;s your big goal?
        </h2>
        <Link to="/signup" className={`${ui.btn} ${styles.start}`}>
          Get started
        </Link>
      </div>

      <ol className={styles.steps}>
        {steps.map(([title, text], i) => (
          <li key={title}>
            <span className={styles.number} aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

export default Workflow;
