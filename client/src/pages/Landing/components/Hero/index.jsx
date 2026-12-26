import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import styles from "./Hero.module.css";
import ui from "../../../../components/ui/ui.module.css";
import CyberButton from "../../../../components/ui/CyberButton";

// A small working example of the product: ticking a task fills the inner ring.
const PHASES = ["Fundamentals", "Guided practice", "Applied projects", "Mastery and review"];
const CURRENT_PHASE = 1;
const TASKS = [
  { title: "Read the Nav2 costmap guide", minutes: 25 },
  { title: "Tune the inflation radius in Gazebo", minutes: 40 },
  { title: "Write down three takeaways", minutes: 10 },
];

// One ring made of `count` equal arcs. pathLength=100 lets us work in percent.
const Ring = ({ radius, count, width, classFor }) => {
  const gap = 1.6;
  const size = 100 / count - gap;

  return Array.from({ length: count }, (_, i) => (
    <circle
      key={i}
      cx="200"
      cy="200"
      r={radius}
      pathLength="100"
      strokeWidth={width}
      strokeDasharray={`${size} ${100 - size}`}
      strokeDashoffset={-(i * (100 / count) + gap / 2)}
      className={classFor(i)}
    />
  ));
};

const Hero = () => {
  const navigate = useNavigate();
  const [done, setDone] = useState([true, false, false]);
  const doneCount = done.filter(Boolean).length;

  const toggle = (index) => setDone(done.map((d, i) => (i === index ? !d : d)));

  return (
    <section className={styles.hero}>
      <div className={styles.content}>
        <h1 className={styles.title}>Turn a long‑term goal into today's tasks</h1>

        <p className={styles.description}>
          MissionOS breaks each goal into phases and gives you a short mission every day. Habits, money and
          your journal live in the same place, so you can see what helps and what gets in the way.
        </p>

        <div className={styles.actions}>
          <CyberButton onClick={() => navigate("/signup")}>Create account</CyberButton>
          <CyberButton variant="secondary" onClick={() => navigate("/login")}>
            Log in
          </CyberButton>
        </div>
      </div>

      <div className={styles.demo}>
        <div className={styles.core}>
          <svg viewBox="0 0 400 400" aria-hidden="true">
            <g transform="rotate(-90 200 200)">
              <Ring
                radius={188}
                count={PHASES.length}
                width={6}
                classFor={(i) =>
                  i < CURRENT_PHASE ? styles.arcDone : i === CURRENT_PHASE ? styles.arcNow : styles.arc
                }
              />
              <Ring
                radius={158}
                count={TASKS.length}
                width={26}
                classFor={(i) => (i < doneCount ? styles.arcDone : styles.arc)}
              />
            </g>
          </svg>

          <div className={styles.center} aria-live="polite">
            <strong>
              {doneCount}/{TASKS.length}
            </strong>
            <span>{doneCount === TASKS.length ? "Mission complete" : "tasks done today"}</span>
          </div>
        </div>

        <div className={styles.mission}>
          <h2>Learn ROS 2 Navigation</h2>
          <p>
            Phase {CURRENT_PHASE + 1} of {PHASES.length}: {PHASES[CURRENT_PHASE]}
          </p>

          <ul className={ui.list}>
            {TASKS.map((task, i) => (
              <li key={task.title} className={ui.listItem}>
                <button
                  className={done[i] ? ui.checked : ui.check}
                  onClick={() => toggle(i)}
                  aria-pressed={done[i]}
                  aria-label={task.title}
                >
                  {done[i] && <Check size={14} strokeWidth={3} />}
                </button>
                <span className={`${styles.task} ${done[i] ? ui.done : ""}`}>{task.title}</span>
                <span className={ui.muted}>{task.minutes} min</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default Hero;
