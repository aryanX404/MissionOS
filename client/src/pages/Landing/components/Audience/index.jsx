import Carousel from "../Carousel";
import styles from "./Audience.module.css";

const PEOPLE = [
  ["Students", "I want 8.5 SPI this semester.", "Classes, attendance and exams sit right next to your goals."],
  ["Professionals", "I want to be cloud certified by June.", "Your plan fits the hour you have after work."],
  ["Exam takers", "I want to pass JLPT N5 in July.", "The whole syllabus, split into months, weeks and days."],
  ["Self-learners", "I want to build my first robot.", "A path to follow, so you always know what to study next."],
  ["Habit builders", "I want to read every single day.", "Small daily wins, with streaks that bring you back."],
];

const Audience = () => (
  <Carousel id="who-its-for" title="Who is it for?" size="small">
    {PEOPLE.map(([who, goal, how]) => (
      <li key={who} className={styles.card}>
        <h3 className={styles.who}>{who}</h3>
        <p className={styles.goal}>&ldquo;{goal}&rdquo;</p>
        <p className={styles.how}>{how}</p>
      </li>
    ))}
  </Carousel>
);

export default Audience;
