import { Children, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import styles from "./Carousel.module.css";
import page from "../../Landing.module.css";

// A section whose cards sit in one row: swipe on a phone, arrows on desktop.
// The arrows and dots disappear when every card already fits.
// size: "wide" (3 across on desktop) or "small" (just under 4 across).
const Carousel = ({ id, title, size = "wide", children }) => {
  const track = useRef(null);
  const [at, setAt] = useState({ index: 0, start: true, end: false });

  useEffect(() => {
    const el = track.current;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const step = el.children[1] ? el.children[1].offsetLeft - el.children[0].offsetLeft : 1;
      const start = el.scrollLeft <= 4;
      const end = el.scrollLeft >= max - 4;
      const index = end && !start ? el.children.length - 1 : Math.round(el.scrollLeft / step);
      setAt((prev) => (prev.index === index && prev.start === start && prev.end === end ? prev : { index, start, end }));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      resize.disconnect();
    };
  }, []);

  const move = (direction) => {
    const el = track.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * (el.children[1].offsetLeft - el.children[0].offsetLeft), behavior: calm ? "auto" : "smooth" });
  };

  const fits = at.start && at.end;

  return (
    <section className={page.section} aria-labelledby={id}>
      <div className={page.container}>
        <div className={styles.head}>
          <h2 id={id} className={page.sectionTitle}>
            {title}
          </h2>
          {!fits && (
            <div className={styles.arrows}>
              <button type="button" onClick={() => move(-1)} disabled={at.start} aria-label={`Previous card: ${title}`}>
                <ArrowLeft size={22} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => move(1)} disabled={at.end} aria-label={`Next card: ${title}`}>
                <ArrowRight size={22} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <ul ref={track} className={`${styles.track} ${styles[size]}`} aria-labelledby={id} tabIndex={fits ? undefined : 0}>
          {children}
        </ul>

        {!fits && (
          <div className={styles.dots} aria-hidden="true">
            {Children.map(children, (_, i) => (
              <span className={i === at.index ? styles.dotOn : undefined} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Carousel;
