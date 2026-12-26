import styles from "./Workflow.module.css";

const steps = [
  {
    title: "Describe the goal",
    description: "Give it a title, a deadline and the hours you can spend each day.",
  },
  {
    title: "Get a roadmap",
    description: "MissionOS splits the goal into phases with dates, and adds a milestone for each one.",
  },
  {
    title: "Do today's mission",
    description: "Each day you get a few timed tasks. Tick them off, swap them, or add your own.",
  },
  {
    title: "Review and adjust",
    description: "Analytics and the coach show where you're falling behind, so you can change the plan.",
  },
];

const Workflow = () => (
  <section id="workflow" className={styles.workflow}>
    <h2>How MissionOS works</h2>

    <ol className={styles.steps}>
      {steps.map((step, i) => (
        <li key={step.title}>
          <span className={styles.number}>{i + 1}</span>
          <h3>{step.title}</h3>
          <p>{step.description}</p>
        </li>
      ))}
    </ol>
  </section>
);

export default Workflow;
