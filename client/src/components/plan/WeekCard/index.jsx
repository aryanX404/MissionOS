// One goal's week, on Today and on the goal page:
//   week      the running week: tick targets as they're done, or edit it
//   proposal  Sunday evening, the coming week: [Looks good] [Edit]. It starts
//             on Monday either way
//   weekEnd   Sunday evening, with targets still open:
//             [Extend one more week] [Move on anyway] [Talk it through]
// Nothing above "this week" changes without a confirm: Extend shows the new
// milestone dates first.

import { useState } from "react";
import { Check, ChevronDown, Pencil, Plus, X } from "lucide-react";
import styles from "./WeekCard.module.css";
import ui from "../../ui/ui.module.css";
import { acceptWeek, tickWeekTarget, previewExtend, endWeek } from "../../../services/goalService";
import { Link } from "react-router-dom";
import { formatDay, fromDayKey, todayKey } from "../../../utils/date";
import { showToast } from "../../../utils/toast";

const MAX_TARGETS = 4;
// "Fri 18"
const shortDay = (day) => fromDayKey(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });

// compact (Today): an accepted week is one line that opens on tap.
const WeekCard = ({ card, goalTitle, onChange, onTalk, showGoal = true, compact = false }) => {
  const { week, type } = card;
  const goalId = card.goalId;
  const [busy, setBusy] = useState("");
  const [editing, setEditing] = useState(false);
  const [focus, setFocus] = useState(week.focus);
  const [targets, setTargets] = useState(week.targets);
  const [preview, setPreview] = useState(null);
  const [openCompact, setOpenCompact] = useState(false);
  const done = new Set(week.targetsDone || []);

  const run = async (label, fn) => {
    setBusy(label);
    try {
      await fn();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy("");
    }
  };

  const accept = (changes) =>
    run("accept", async () => {
      const saved = await acceptWeek(goalId, week._id, changes);
      setEditing(false);
      onChange({ ...card, type: "week", week: saved }, { reload: true });
      showToast(type === "proposal" ? "Week saved. Daily tasks come from it." : "Week saved.");
    });

  const saveEdit = () => {
    const list = targets.map((t) => t.trim()).filter(Boolean);
    if (!focus.trim() || !list.length) {
      showToast("The week needs a focus and at least one target.");
      return;
    }
    accept({ focus: focus.trim(), targets: list });
  };

  // Ticks show at once; a failed save puts the box back.
  const tick = async (index) => {
    const next = !done.has(index);
    const optimistic = { ...week, targetsDone: next ? [...done, index] : [...done].filter((i) => i !== index) };
    onChange({ ...card, week: optimistic });
    try {
      const { week: saved, progress } = await tickWeekTarget(goalId, week._id, index, next);
      onChange({ ...card, week: saved }, { progress });
    } catch (err) {
      onChange({ ...card, week });
      showToast(`Couldn't save. ${err.message}`);
    }
  };

  const showExtend = () =>
    run("preview", async () => {
      setPreview(await previewExtend(goalId, week._id));
    });

  const settle = (choice) =>
    run(choice, async () => {
      await endWeek(goalId, week._id, choice, todayKey());
      showToast(choice === "extend" ? "One more week added. Later milestones moved." : "Moving on to this week.");
      onChange(null, { reload: true });
    });

  const title = showGoal ? `${goalTitle}: ` : "";

  // ---- Last week ended with open targets -----------------------------------
  if (type === "weekEnd") {
    const open = week.targets.filter((_, i) => !done.has(i));
    return (
      <section className={`${styles.card} ${styles.end}`} aria-label={`Last week, ${goalTitle}`}>
        <p className={styles.kicker}>Week ended{showGoal ? ` · ${goalTitle}` : ""}</p>
        <h2 className={styles.focus}>{week.focus}</h2>
        <p className={styles.muted}>
          <span className="num">{week.targets.length - open.length}</span> of <span className="num">{week.targets.length}</span>{" "}
          targets done. Still open:
        </p>
        <ul className={styles.openList}>
          {open.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>

        {preview ? (
          <div className={styles.preview}>
            <p>
              <strong>{preview.milestone.title}</strong> gets one more week: ends{" "}
              {formatDay(preview.milestone.to)} (was {formatDay(preview.milestone.from)}).
            </p>
            {preview.laterMilestones > 0 && (
              <p>
                {preview.laterMilestones === 1 ? "The next milestone moves" : `The ${preview.laterMilestones} later milestones move`} a
                week. Finish: {formatDay(preview.finishTo)} (was {formatDay(preview.finishFrom)}).
              </p>
            )}
            {preview.pastDeadline && (
              <p className={styles.warn}>That&apos;s past your deadline of {formatDay(preview.deadline)}.</p>
            )}
            <p className={styles.muted}>Next week carries on with the open targets.</p>
            <div className={styles.actions}>
              <button className={ui.btn} onClick={() => settle("extend")} disabled={Boolean(busy)}>
                {busy === "extend" ? "Extending…" : "Confirm extend"}
              </button>
              <button className={ui.btnGhost} onClick={() => setPreview(null)} disabled={Boolean(busy)}>
                Back
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.actions}>
            <button className={ui.btn} onClick={showExtend} disabled={Boolean(busy)}>
              {busy === "preview" ? "Checking…" : "Extend one more week"}
            </button>
            <button className={ui.btnGhost} onClick={() => settle("moveOn")} disabled={Boolean(busy)}>
              {busy === "moveOn" ? "Moving on…" : "Move on anyway"}
            </button>
            {onTalk && (
              <button className={ui.btnGhost} onClick={onTalk} disabled={Boolean(busy)}>
                Talk it through
              </button>
            )}
          </div>
        )}
      </section>
    );
  }

  // ---- Editing a proposal (or the running week) ------------------------------
  if (editing) {
    return (
      <section className={styles.card} aria-label={`Edit this week, ${goalTitle}`}>
        <p className={styles.kicker}>
          {card.upcoming ? "Next week" : "This week"}
          {showGoal ? ` · ${goalTitle}` : ""}
        </p>
        <label className={styles.label}>
          Focus
          <input className={ui.input} value={focus} maxLength={60} onChange={(e) => setFocus(e.target.value)} />
        </label>
        <div className={styles.label}>
          Targets
          {targets.map((t, i) => (
            <div key={i} className={styles.editRow}>
              <textarea
                className={`${ui.input} ${styles.grow}`}
                rows={1}
                value={t}
                maxLength={140}
                aria-label={`Target ${i + 1}`}
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                onChange={(e) =>
                  setTargets((list) => list.map((x, j) => (j === i ? e.target.value.replace(/\n/g, " ") : x)))
                }
              />
              <button
                className={ui.iconBtn}
                onClick={() => setTargets((list) => list.filter((_, j) => j !== i))}
                aria-label={`Remove target ${i + 1}`}
                disabled={targets.length <= 1}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ))}
          {targets.length < MAX_TARGETS && (
            <button className={styles.add} onClick={() => setTargets((list) => [...list, ""])}>
              <Plus size={14} aria-hidden="true" /> Add target
            </button>
          )}
        </div>
        <div className={styles.actions}>
          <button className={ui.btn} onClick={saveEdit} disabled={Boolean(busy)}>
            {busy === "accept" ? "Saving…" : "Save"}
          </button>
          <button
            className={ui.btnGhost}
            onClick={() => {
              setEditing(false);
              setFocus(week.focus);
              setTargets(week.targets);
            }}
          >
            Cancel
          </button>
        </div>
      </section>
    );
  }

  // ---- Proposal or the running week --------------------------------------------
  const proposal = type === "proposal";
  if (compact && !proposal && !openCompact) {
    return (
      <button className={styles.compact} onClick={() => setOpenCompact(true)} aria-expanded="false">
        <span className={styles.compactText}>
          <span className={styles.kicker}>This week{showGoal ? ` · ${goalTitle}` : ""}</span>
          <span className={styles.compactFocus}>{week.focus}</span>
        </span>
        <span className={`num ${styles.count}`}>
          {done.size}/{week.targets.length}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
    );
  }
  return (
    <section className={`${styles.card} ${proposal ? styles.proposal : ""}`} aria-label={`This week, ${goalTitle}`}>
      <div className={styles.headRow}>
        <p className={styles.kicker}>
          {card.upcoming ? "Next week" : "This week"}
          {showGoal ? ` · ${goalTitle}` : ""}
        </p>
        {!proposal &&
          (compact ? (
            <button className={styles.editLink} onClick={() => setOpenCompact(false)} aria-expanded="true">
              Hide
            </button>
          ) : (
            <span className={`num ${styles.count}`}>
              {done.size}/{week.targets.length}
            </span>
          ))}
      </div>
      <h2 className={styles.focus}>
        <span className={styles.srOnly}>{title}</span>
        {week.focus}
      </h2>

      {card.marked?.length > 0 && (
        <p className={styles.muted}>
          Planned around {card.marked.map((m) => `${shortDay(m.day)} (${m.what})`).join(", ")}
          {card.hours != null && card.usualHours != null && card.hours < card.usualHours && (
            <>
              {" · "}about <span className="num">{card.hours}h</span> this week instead of{" "}
              <span className="num">{card.usualHours}h</span>
            </>
          )}
          .{" "}
          <Link to="/calendar">Calendar</Link>
        </p>
      )}

      {proposal ? (
        <ul className={styles.openList}>
          {week.targets.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : (
        <ul className={styles.targets}>
          {week.targets.map((t, i) => (
            <li key={`${i}-${t}`}>
              <button
                className={done.has(i) ? ui.checked : ui.check}
                onClick={() => tick(i)}
                aria-pressed={done.has(i)}
                aria-label={`${done.has(i) ? "Untick" : "Tick"}: ${t}`}
              >
                {done.has(i) && <Check size={14} aria-hidden="true" />}
              </button>
              <span className={done.has(i) ? styles.targetDone : ""}>{t}</span>
            </li>
          ))}
        </ul>
      )}

      {proposal ? (
        <>
          <p className={styles.muted}>
            {card.upcoming ? "This starts on Monday. Change it now if it doesn't fit." : "Accept to get today's tasks for this goal."}
          </p>
          <div className={styles.actions}>
            <button className={ui.btn} onClick={() => accept({})} disabled={Boolean(busy)}>
              {busy === "accept" ? "Saving…" : "Looks good"}
            </button>
            <button className={ui.btnGhost} onClick={() => setEditing(true)} disabled={Boolean(busy)}>
              <Pencil size={14} aria-hidden="true" /> Edit
            </button>
          </div>
        </>
      ) : (
        <button className={styles.editLink} onClick={() => setEditing(true)}>
          Edit week
        </button>
      )}
    </section>
  );
};

export default WeekCard;
