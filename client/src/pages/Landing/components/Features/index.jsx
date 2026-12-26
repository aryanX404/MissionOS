import Carousel from "../Carousel";
import Screen from "../Screen";
import styles from "./Features.module.css";

const FEATURES = [
  ["today", "Your day, planned by 5 AM", "Wake up to a short list for every goal.", "The Today screen with the next task and a Done button"],
  ["roadmap", "A roadmap you can follow", "Big goals become months, weeks and today's tasks.", "A goal's roadmap with this week's targets"],
  ["calendar", "See how each day went", "The fuller the ring, the better the day.", "The calendar with a progress ring around each day"],
  ["college", "College, sorted", "Classes, attendance, exams and SPI together.", "The College tab with today's classes and attendance buttons"],
  ["habits", "Habits that stick", "Tick them daily and watch the streak grow.", "The Habits screen with streaks for four habits"],
  ["coach", "A coach that knows your plan", "Ask what to do next. It has the answer.", "The coach answering what to do next with three tasks"],
];

const Features = () => (
  <Carousel id="features" title="See what you get">
    {FEATURES.map(([name, title, text, alt]) => (
      <li key={name} className={styles.card}>
        <div className={styles.words}>
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
        <Screen name={name} alt={alt} className={styles.screen} />
      </li>
    ))}
  </Carousel>
);

export default Features;
