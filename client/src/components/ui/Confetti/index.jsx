import { useEffect, useState } from "react";
import styles from "./Confetti.module.css";

const PIECES = 22;
const COLORS = ["var(--accent)", "var(--success)", "var(--streak)", "var(--warning)"];

// A small, one-shot burst of confetti from the top of its parent (which
// should be position: relative). Renders nothing for reduced motion.
const Confetti = () => {
  const [visible, setVisible] = useState(
    () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 1600);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <span className={styles.layer} aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => {
        // Spread evenly with a little fixed jitter (no randomness in render).
        const x = ((i * 37) % 100) - 50;
        return (
          <span
            key={i}
            className={styles.piece}
            style={{
              left: `${50 + x * 0.9}%`,
              background: COLORS[i % COLORS.length],
              "--dx": `${x * 1.2}px`,
              "--rot": `${(i * 67) % 360}deg`,
              animationDelay: `${(i % 5) * 40}ms`,
            }}
          />
        );
      })}
    </span>
  );
};

export default Confetti;
