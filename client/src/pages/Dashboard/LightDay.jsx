// "Light day": first a push to do it anyway, then pick how much, see what it does to the rest of the week, then
// confirm. Rest keeps the streak (at most one a week).
import { useState } from "react";
import styles from "./Dashboard.module.css";
import ui from "../../components/ui/ui.module.css";
import Chips from "../../components/ui/Chips";
import { fromDayKey } from "../../utils/date";
import { lighterPep } from "../../utils/pep";

const OPTIONS = { "About half": "half", "Just 15 minutes": "quarter", "Rest today": "rest" };
const MAX_MAKE_UP = 30;
const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);

// Minutes dropped today, and what each later day this week gets back.
const lightPreview = (mode, openMinutes, day) => {
  const dropped =
    mode === "half" ? openMinutes - Math.round(openMinutes / 2 / 5) * 5 : mode === "quarter" ? Math.max(0, openMinutes - 15) : openMinutes;
  const weekday = fromDayKey(day).getDay() || 7; // Monday 1 ... Sunday 7
  const daysLeft = 7 - weekday;
  const perDay = dropped > 0 && daysLeft > 0 ? Math.min(MAX_MAKE_UP, round5(dropped / daysLeft)) : 0;
  return { dropped, daysLeft, perDay };
};

const LightDay = ({ day, openMinutes, next, restUsed, onConfirm, onCancel, busy }) => {
  const [picked, setPicked] = useState([]);
  const [pep] = useState(() => lighterPep(next));
  const [sure, setSure] = useState(false);
  const mode = OPTIONS[picked[0]];
  const p = mode ? lightPreview(mode, openMinutes, day) : null;

  if (!sure) {
    return (
      <div className={styles.light} role="group" aria-label="Light day">
        <p className={styles.lightTitle}>{pep.title}</p>
        <p className={styles.lightPreview}>{pep.text}</p>
        <div className={styles.lightActions}>
          <button className={ui.btn} onClick={onCancel}>
            Okay, I&apos;m on it
          </button>
          <button className={ui.btnGhost} onClick={() => setSure(true)}>
            I still need it lighter
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.light} role="group" aria-label="Light day">
      <p className={styles.lightTitle}>How much can you do today?</p>
      <Chips options={Object.keys(OPTIONS)} value={picked} onChange={setPicked} label="How much today" />
      {mode === "rest" && restUsed && (
        <p className={ui.error}>You&apos;ve had your rest day this week. Try &ldquo;Just 15 minutes&rdquo;.</p>
      )}
      {p && !(mode === "rest" && restUsed) && (
        <p className={styles.lightPreview}>
          {mode === "rest" ? "No tasks today; your streak is safe. " : ""}
          {p.perDay > 0 ? (
            <>
              Rest of week: <strong className="num">+{p.perDay} min/day</strong>
            </>
          ) : p.daysLeft === 0 ? (
            "It's the last day of the week, so nothing carries over."
          ) : (
            "Nothing to make up."
          )}
        </p>
      )}
      <div className={styles.lightActions}>
        <button className={ui.btn} disabled={!mode || busy || (mode === "rest" && restUsed)} onClick={() => onConfirm(mode)}>
          {busy ? "Updating…" : "Confirm"}
        </button>
        <button className={ui.btnGhost} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  );
};

export default LightDay;
