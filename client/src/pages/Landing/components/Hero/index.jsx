import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import styles from "./Hero.module.css";
import page from "../../Landing.module.css";
import ui from "../../../../components/ui/ui.module.css";

// A static picture of the Today screen (not interactive).
const GROUPS = [
  {
    goal: "Become a Robotics Engineer",
    meta: "2/3 today · goal 18%",
    tasks: [
      ["Install ROS 2 Humble and run the turtlesim demo", true],
      ["Write a ROS 2 publisher node that sends /cmd_vel", true],
      ["Write 3 things you learned about ROS 2 topics", false],
    ],
  },
  {
    goal: "Run a half marathon",
    meta: "1/2 today · goal 41%",
    tasks: [
      ["Easy run: 5 km at conversation pace", true],
      ["Mobility: 10 minutes for hips and calves", false],
    ],
  },
];

const HABITS = [
  ["Read 10 pages", true, 12],
  ["No phone after 11", false, 4],
];

const TodayMock = () => (
  <div className={styles.mock} role="img" aria-label="The Today screen: progress, habits and two goals with their tasks">
    <div className={styles.mockHead}>
      <span className={styles.mockTitle}>Today · Mon, 14 Dec</span>
      <span className={`num ${styles.mockStreak}`}>🔥 5</span>
    </div>
    <div className={styles.mockSummary}>
      <span>
        <span className="num">3</span> of <span className="num">5</span> done
      </span>
      <span className={styles.mockTrack}>
        <span className={styles.mockFill} style={{ transform: "scaleX(0.6)" }} />
      </span>
    </div>

    <div className={styles.mockHabits}>
      {HABITS.map(([name, done, streak]) => (
        <span key={name} className={done ? `${styles.chip} ${styles.chipDone}` : styles.chip}>
          <span className={styles.chipBox}>{done && <Check size={10} strokeWidth={3} />}</span>
          {name}
          <span className="num">🔥{streak}</span>
        </span>
      ))}
    </div>

    {GROUPS.map((group) => (
      <div key={group.goal} className={styles.group}>
        <span className={styles.groupTitle}>{group.goal}</span>
        <span className={styles.groupMeta}>{group.meta}</span>
        <ul className={styles.tasks}>
          {group.tasks.map(([title, done]) => (
            <li key={title} className={styles.task}>
              <span className={done ? `${styles.box} ${styles.boxDone}` : styles.box}>
                {done && <Check size={11} strokeWidth={3} />}
              </span>
              <span className={done ? styles.taskDone : undefined}>{title}</span>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
);

const Hero = () => (
  <section className={styles.hero}>
    <div className={`${page.container} ${styles.inner}`}>
      <div className={styles.copy}>
        <h1 className={styles.title}>A clear plan for today, for every goal.</h1>
        <p className={styles.subtitle}>
          Add your goals. Every morning at 6, MissionOS writes today&apos;s tasks for each one, based on what you did
          and skipped yesterday. You tick them off.
        </p>
        <div className={styles.actions}>
          <Link to="/signup" className={ui.btn}>
            Get started
          </Link>
          <Link to="/login" className={ui.btnGhost}>
            Log in
          </Link>
        </div>
      </div>

      <TodayMock />
    </div>
  </section>
);

export default Hero;
