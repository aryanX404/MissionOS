import { Link } from "react-router-dom";
import Screen from "../Screen";
import styles from "./Hero.module.css";
import page from "../../Landing.module.css";

// The one loud moment of the page: a blue field with the app rising out of it.
const Hero = () => (
  <section className={styles.hero}>
    <div className={`${page.container} ${styles.inner}`}>
      <div className={styles.copy}>
        <h1 className={styles.title}>Big goals, one day at a time.</h1>
        <p className={styles.subtitle}>
          Tell MissionOS what you want to achieve. It builds the plan, gives you today&apos;s tasks and keeps you going.
        </p>
        <div className={styles.actions}>
          <Link to="/signup" className={styles.start}>
            Get started
          </Link>
          <Link to="/login" className={styles.login}>
            I have an account
          </Link>
        </div>
      </div>

      <div className={styles.stage}>
        <Screen name="roadmap" alt="" eager className={styles.back} />
        <Screen name="today" alt="The Today screen: 3 of 6 tasks done, the next task, habits and a goal" eager className={styles.front} />
      </div>
    </div>
  </section>
);

export default Hero;
