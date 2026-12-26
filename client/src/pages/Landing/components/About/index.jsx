import Carousel from "../Carousel";
import styles from "./About.module.css";

const SMART = [
  ["Specific", "Run a half marathon"],
  ["Measurable", "21 km without stopping"],
  ["Achievable", "I run 5 km today"],
  ["Relevant", "I want to be fit again"],
  ["Time-bound", "By 30 April"],
];

const GOALS = [
  ["Learn ROS 2", "Write a publisher node"],
  ["Pass JLPT N5", "Learn 10 new kanji"],
  ["Run a half marathon", "Easy run, 5 km"],
];

const About = () => (
  <Carousel id="what-it-is" title="What is MissionOS?">
    <li className={`${styles.card} ${styles.partner}`}>
      <h3>A partner in your success</h3>
      <p className={styles.quote}>
        &ldquo;Three tasks today, Boss. The first takes 20 minutes. Your tea takes longer.&rdquo;
      </p>
      <p className={styles.text}>It plans your day, cheers you on, and gives you a push when you slow down.</p>
    </li>

    <li className={`${styles.card} ${styles.method}`}>
      <h3>Planning with a proven method</h3>
      <dl className={styles.smart}>
        {SMART.map(([name, example]) => (
          <div key={name}>
            <b aria-hidden="true">{name[0]}</b>
            <dt>{name}</dt>
            <dd>{example}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.text}>A few questions turn a wish into a SMART goal.</p>
    </li>

    <li className={`${styles.card} ${styles.together}`}>
      <h3>Goals and plans in one place</h3>
      <ul className={styles.goals}>
        {GOALS.map(([goal, task]) => (
          <li key={goal}>
            {goal}
            <strong>{task}</strong>
          </li>
        ))}
      </ul>
      <p className={styles.text}>Every goal has its own roadmap. Together they make one simple list for today.</p>
    </li>
  </Carousel>
);

export default About;
