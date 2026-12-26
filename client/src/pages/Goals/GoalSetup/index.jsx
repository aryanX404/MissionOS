import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, Lock, MessageCircle } from "lucide-react";
import AppShell from "../../../layouts/AppShell";
import Chips from "../../../components/ui/Chips";
import MilestoneEditor from "../../../components/plan/MilestoneEditor";
import GoalChat from "../../../components/plan/GoalChat";
import SmartGoal from "../../../components/plan/SmartGoal";
import StepLevel from "./StepLevel";
import StepSmart from "./StepSmart";
import { levelKey, readQuestions, smartKey } from "./useQuestions";
import ui from "../../../components/ui/ui.module.css";
import styles from "./GoalSetup.module.css";
import {
  checkFeasibility,
  createGoal,
  getGoalById,
  lockPlan,
  proposePlan,
  saveDraftPlan,
  updateGoal,
} from "../../../services/goalService";
import { addDays, formatDay, mondayOf, todayKey, toInputDate } from "../../../utils/date";
import { showToast } from "../../../utils/toast";
import { forget } from "../../../utils/cache";

const STEPS = ["Describe", "Your level", "Your target", "Time", "Your roadmap", "Review"];

const HOURS = [
  { label: "15 min", value: 0.25 },
  { label: "30 min", value: 0.5 },
  { label: "1 h", value: 1 },
  { label: "1.5 h", value: 1.5 },
  { label: "2 h", value: 2 },
  { label: "3 h", value: 3 },
  { label: "4 h", value: 4 },
];
const hoursLabel = (value) => HOURS.find((h) => h.value === value)?.label || `${value} h`;
const closestHours = (value) =>
  HOURS.reduce((best, h) => (Math.abs(h.value - value) < Math.abs(best.value - value) ? h : best), HOURS[2]).value;

// Where a goal is in setup, from what it already has.
const stepFor = (goal) => {
  if (goal.draftPlan?.milestones?.length) return 6;
  if (!goal.levelAnswers?.length) return 2;
  if (!goal.smartAnswers?.length || !goal.doneLooksLike) return 3;
  return goal.deadline && goal.feasibility?.verdict ? 5 : 4;
};

const Stepper = ({ step }) => (
  <div className={styles.stepper}>
    <p className={styles.stepName}>
      Step <span className="num">{step}</span> of 6 · {STEPS[step - 1]}
    </p>
    <div className={styles.bar} aria-hidden="true">
      {STEPS.map((name, i) => (
        <span key={name} className={i < step ? styles.barOn : undefined} />
      ))}
    </div>
  </div>
);

// ---- Step 1: Describe -------------------------------------------------------

const StepDescribe = ({ onCreated }) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return setError("What's your goal? Add a short title.");
    setBusy(true);
    setError("");
    try {
      onCreated(await createGoal({ title: title.trim(), description: description.trim() }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className={styles.step} onSubmit={submit}>
      <h1 className={styles.heading}>What&apos;s your goal?</h1>
      <label className={styles.field}>
        <span className={styles.label}>Goal</span>
        <input
          className={ui.input}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Run a marathon, or learn C++"
          maxLength={100}
          autoFocus
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Tell us about it</span>
        <textarea
          className={ui.input}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          maxLength={1000}
          placeholder={"What do you want to reach?\nWhy does it matter to you?\nWhere are you with it today?"}
        />
        <span className={styles.hint}>Your own words. The plan starts from where you are, not from zero.</span>
      </label>
      {error && <p className={ui.error}>{error}</p>}
      <div className={styles.actions}>
        <button className={ui.btn} disabled={busy}>
          {busy ? "Saving…" : "Next"}
        </button>
      </div>
    </form>
  );
};

// ---- Step 4: Time -----------------------------------------------------------

const VERDICT = {
  realistic: { label: "Realistic", className: "good" },
  tight: { label: "Tight", className: "warn" },
  unrealistic: { label: "Unrealistic", className: "bad" },
};

const StepTime = ({ goal, onDone, onBack }) => {
  // The AI's date for this target, until the user has picked one.
  const [deadline, setDeadline] = useState(
    () => toInputDate(goal.deadline) || addDays(todayKey(), 7 * (readQuestions(smartKey(goal._id))?.suggestedWeeks || 13)),
  );
  // The AI's suggestion until the user has picked hours themselves.
  const [hours, setHours] = useState(() => {
    if (goal.feasibility?.checkedFor) return closestHours(goal.estimatedDailyHours);
    return closestHours(readQuestions(levelKey(goal._id))?.suggestedHoursPerDay || goal.estimatedDailyHours || 1);
  });
  const [verdict, setVerdict] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const hoursRef = useRef(null);

  const check = async () => {
    setBusy("check");
    setError("");
    try {
      setVerdict(await checkFeasibility(goal._id, { deadline, hoursPerDay: hours, day: todayKey() }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const choose = async (chosenDeadline) => {
    setBusy("save");
    setError("");
    try {
      onDone(await updateGoal(goal._id, { deadline: chosenDeadline, estimatedDailyHours: hours, day: todayKey() }));
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  };

  const changeHours = () => {
    setVerdict(null);
    hoursRef.current?.querySelector("button")?.focus();
  };

  const v = verdict && VERDICT[verdict.verdict];

  return (
    <div className={styles.step}>
      <h1 className={styles.heading}>When do you want it done?</h1>

      <label className={styles.field}>
        <span className={styles.label}>Deadline</span>
        <input
          className={`${ui.input} ${styles.date}`}
          type="date"
          value={deadline}
          min={addDays(todayKey(), 7)}
          onChange={(e) => {
            setDeadline(e.target.value);
            setVerdict(null);
          }}
        />
      </label>

      <fieldset className={styles.question} ref={hoursRef}>
        <legend className={styles.label}>Time a day for this goal</legend>
        <Chips
          label="Time a day"
          options={HOURS.map((h) => h.label)}
          value={[hoursLabel(hours)]}
          onChange={([label]) => {
            if (!label) return;
            setHours(HOURS.find((h) => h.label === label).value);
            setVerdict(null);
          }}
        />
      </fieldset>

      {!verdict && (
        <div className={styles.actions}>
          <button className={ui.btnGhost} onClick={onBack}>
            Back
          </button>
          <button className={ui.btn} onClick={check} disabled={!deadline || busy === "check"}>
            {busy === "check" ? "Checking…" : "Check my timeline"}
          </button>
        </div>
      )}

      {verdict && (
        <div className={`${styles.verdict} ${styles[v.className]}`} role="status">
          <p>
            <span className={styles.verdictBadge}>{v.label}</span>
          </p>
          <p>{verdict.reason}</p>
          <p className={styles.muted}>
            About <span className="num">{verdict.totalHours}</span> hours in all. At {hoursLabel(hours)} a day you&apos;d
            finish around <strong>{formatDay(verdict.suggestedDeadline, { day: "numeric", month: "short", year: "numeric" })}</strong>.
          </p>
          <div className={styles.choices}>
            {verdict.verdict === "realistic" ? (
              <button className={ui.btn} onClick={() => choose(deadline)} disabled={busy === "save"}>
                Continue
              </button>
            ) : (
              <>
                <button className={ui.btnGhost} onClick={() => choose(deadline)} disabled={busy === "save"}>
                  Keep my date
                </button>
                <button className={ui.btn} onClick={() => choose(verdict.suggestedDeadline)} disabled={busy === "save"}>
                  Use {formatDay(verdict.suggestedDeadline, { day: "numeric", month: "short", year: "numeric" })}
                </button>
                <button className={ui.btnGhost} onClick={changeHours} disabled={busy === "save"}>
                  Change hours/day
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {error && <p className={ui.error}>{error}</p>}
    </div>
  );
};

// ---- Step 5: Your roadmap --------------------------------------------------

// "28 Dec – 24 Jan" for each month, running on from this week.
const withDates = (milestones) => {
  let cursor = mondayOf(todayKey());
  return milestones.map((m) => {
    const start = cursor;
    cursor = addDays(start, m.estimatedWeeks * 7);
    return { ...m, start, dates: `${formatDay(start)} – ${formatDay(addDays(cursor, -1))}` };
  });
};

const weeksTotal = (milestones) => milestones.reduce((s, m) => s + m.estimatedWeeks, 0);

const StepPlan = ({ goal, onPlanned, onNext, onBack }) => {
  const [error, setError] = useState("");
  const plan = goal.draftPlan?.milestones?.length ? goal.draftPlan : null;
  const asked = useRef(false);

  const make = useCallback(
    () =>
      proposePlan(goal._id, todayKey())
        .then(onPlanned)
        .catch((err) => setError(err.message)),
    [goal._id, onPlanned],
  );

  useEffect(() => {
    if (!plan && !asked.current) {
      asked.current = true;
      make();
    }
  }, [plan, make]);

  if (!plan) {
    return (
      <div className={styles.step}>
        <h1 className={styles.heading}>Your roadmap</h1>
        {error ? (
          <>
            <p className={ui.error}>{error}</p>
            <div className={styles.actions}>
              <button className={ui.btnGhost} onClick={onBack}>
                Back
              </button>
              <button
                className={ui.btn}
                onClick={() => {
                  setError("");
                  make();
                }}
              >
                Try again
              </button>
            </div>
          </>
        ) : (
          <p className={styles.thinking}>Planning your months and weeks from where you are…</p>
        )}
      </div>
    );
  }

  const weeks = weeksTotal(plan.milestones);
  const months = withDates(plan.milestones);
  const end = addDays(months[0].start, weeks * 7 - 1);
  const deadline = toInputDate(goal.deadline);
  return (
    <div className={styles.step}>
      <h1 className={styles.heading}>Your roadmap</h1>
      <p className={styles.lead}>
        <span className="num">{weeks}</span> {weeks === 1 ? "week" : "weeks"}, month by month. Your daily tasks come from each week.
      </p>

      {goal.smart?.specific && (
        <div className={styles.smart}>
          <SmartGoal smart={goal.smart} deadline={goal.deadline} hoursPerDay={goal.estimatedDailyHours} />
        </div>
      )}

      {deadline && end > addDays(deadline, 6) && (
        <p className={styles.late} role="status">
          This runs to {formatDay(end)}, after your deadline of {formatDay(deadline)}. You can shorten it in the next step.
        </p>
      )}

      <ol className={styles.timeline}>
        {months.map((m, i) => (
          <li key={m.key || i}>
            <span className={styles.dot} aria-hidden="true" />
            <div>
              <p className={styles.mDates}>{m.dates}</p>
              <p className={styles.mTitle}>{m.title}</p>
              <p className={styles.mText}>{m.description}</p>
              {m.weeks?.length > 0 && (
                <details className={styles.weekList} open={i === 0}>
                  <summary>
                    {m.weeks.length === 1 ? "1 week" : `${m.weeks.length} weeks`} <ChevronDown size={16} aria-hidden="true" />
                  </summary>
                  <ol>
                    {m.weeks.map((w, j) => (
                      <li key={`${j}-${w.focus}`}>
                        <span className={styles.weekName}>
                          Week {j + 1}: {w.focus}
                        </span>
                        {w.outcome && <span className={styles.mText}>{w.outcome}</span>}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          </li>
        ))}
      </ol>

      {plan.firstWeek?.focus && (
        <div className={styles.week}>
          <p className={styles.weekLabel}>This week&apos;s targets: {plan.firstWeek.focus}</p>
          <ul>
            {plan.firstWeek.targets.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      <div className={styles.actions}>
        <button className={ui.btnGhost} onClick={onBack}>
          Back
        </button>
        <button className={ui.btn} onClick={onNext}>
          Review and edit
        </button>
      </div>
    </div>
  );
};

// ---- Step 6: Review ---------------------------------------------------------

const StepReview = ({ goal, onBack, onLocked, onGoalChange }) => {
  const [milestones, setMilestones] = useState(goal.draftPlan.milestones);
  const [week, setWeek] = useState(goal.draftPlan.firstWeek || { focus: "", targets: [] });
  const [smart, setSmart] = useState(goal.smart?.specific ? goal.smart : null);
  const [saving, setSaving] = useState("saved");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const timer = useRef(null);
  const first = useRef(true);
  const closeChat = useCallback(() => setChatOpen(false), []);

  // Every edit is saved a moment later (the plan isn't live until locked).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    setSaving("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const ready = milestones.filter((m) => m.title.trim());
      if (!ready.length) return setSaving("saved");
      saveDraftPlan(goal._id, { milestones: ready, firstWeek: week, smart })
        .then(() => setSaving("saved"))
        .catch((err) => {
          setSaving("error");
          setError(err.message);
        });
    }, 700);
    return () => clearTimeout(timer.current);
  }, [milestones, week, smart, goal._id]);

  const empty = milestones.some((m) => !m.title.trim());

  // The chat reads the saved draft: save any edit still waiting first.
  const openChat = async () => {
    clearTimeout(timer.current);
    const ready = milestones.filter((m) => m.title.trim());
    if (ready.length) {
      try {
        await saveDraftPlan(goal._id, { milestones: ready, firstWeek: week, smart });
        setSaving("saved");
      } catch (err) {
        setError(err.message);
        return;
      }
    }
    setChatOpen(true);
  };

  // A chat suggestion was applied to the draft: show it in the editor.
  const chatApplied = ({ goal: updated }) => {
    setMilestones(updated.draftPlan.milestones);
    onGoalChange(updated);
    showToast("Plan updated. Change anything you like before locking.");
  };

  const lock = async () => {
    setBusy(true);
    setError("");
    try {
      clearTimeout(timer.current);
      await saveDraftPlan(goal._id, { milestones, firstWeek: week, smart });
      const result = await lockPlan(goal._id, todayKey());
      onLocked(result.goal);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className={styles.step}>
      <div className={styles.reviewHead}>
        <h1 className={styles.heading}>Review your plan</h1>
        <span className={styles.saved} aria-live="polite">
          {saving === "saving" ? "Saving…" : saving === "saved" ? "Saved" : ""}
        </span>
      </div>
      <p className={styles.lead}>
        Change anything: wording, topics, weeks, order. Once you lock it, it only changes when you approve a change.
      </p>

      <button className={`${ui.btnGhost} ${styles.talk}`} onClick={openChat}>
        <MessageCircle size={16} aria-hidden="true" /> Talk it through
      </button>

      {smart && (
        <section className={styles.smart} aria-label="Your SMART goal">
          <SmartGoal smart={smart} deadline={goal.deadline} hoursPerDay={goal.estimatedDailyHours} onChange={setSmart} />
        </section>
      )}

      <MilestoneEditor milestones={milestones} onChange={setMilestones} />

      <div className={styles.week}>
        <label className={styles.field}>
          <span className={styles.weekLabel}>First week&apos;s focus</span>
          <input
            className={ui.input}
            value={week.focus}
            onChange={(e) => setWeek((w) => ({ ...w, focus: e.target.value.slice(0, 60) }))}
          />
        </label>
        {week.targets.map((t, i) => (
          <input
            key={i}
            className={ui.input}
            value={t}
            aria-label={`Target ${i + 1}`}
            onChange={(e) =>
              setWeek((w) => ({ ...w, targets: w.targets.map((x, j) => (j === i ? e.target.value.slice(0, 140) : x)) }))
            }
          />
        ))}
      </div>

      {error && <p className={ui.error}>{error}</p>}
      <div className={styles.actions}>
        <button className={ui.btnGhost} onClick={onBack}>
          Back
        </button>
        <button className={ui.btn} onClick={lock} disabled={busy || empty || !milestones.length}>
          <Lock size={16} aria-hidden="true" /> {busy ? "Locking…" : "Lock plan"}
        </button>
      </div>
      {empty && <p className={styles.hint}>Give every milestone a name first.</p>}

      {chatOpen && <GoalChat goal={goal} stage="draft" onClose={closeChat} onApplied={chatApplied} />}
    </div>
  );
};

// ---- The page ---------------------------------------------------------------

// /goals/new (step 1) and /goals/:goalId/setup (steps 2-6, ?step=n).
const GoalSetup = () => {
  const { goalId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [goal, setGoal] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!goalId) return;
    getGoalById(goalId)
      .then((g) => {
        if (g.planStatus === "locked") navigate(`/goals/${g._id}`, { replace: true });
        else setGoal(g);
      })
      .catch((err) => setError(err.message));
  }, [goalId, navigate]);

  const wanted = Number(searchParams.get("step"));
  const step = !goalId ? 1 : goal ? Math.min(wanted >= 2 && wanted <= 6 ? wanted : stepFor(goal), stepFor(goal) + 1, 6) : null;
  const go = (n) => setSearchParams({ step: String(n) });

  // Each step starts at the top of the page.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const onCreated = (created) => {
    forget("goals");
    navigate(`/goals/${created._id}/setup?step=2`, { replace: true });
  };

  const onLocked = (locked) => {
    sessionStorage.removeItem(levelKey(locked._id));
    sessionStorage.removeItem(smartKey(locked._id));
    forget("goals");
    showToast("Plan locked. Your daily tasks start today.");
    navigate(`/goals/${locked._id}`, { replace: true });
  };

  return (
    <AppShell>
      <section className={styles.setup}>
        <Link className={styles.back} to={goal ? `/goals/${goal._id}` : "/goals"}>
          <ArrowLeft size={16} aria-hidden="true" /> {goal ? goal.title : "Goals"}
        </Link>
        {error && <p className={ui.error}>{error}</p>}
        {step && <Stepper step={step} />}

        {step === 1 && <StepDescribe onCreated={onCreated} />}
        {step === 2 && (
          <StepLevel
            goal={goal}
            onBack={() => navigate(`/goals/${goal._id}`)}
            onDone={(saved) => {
              // Another level needs other follow-up questions.
              if (saved.startingLevel !== goal.startingLevel) sessionStorage.removeItem(smartKey(goal._id));
              setGoal(saved);
              go(3);
            }}
          />
        )}
        {step === 3 && (
          <StepSmart
            goal={goal}
            onBack={() => go(2)}
            onDone={(saved) => {
              setGoal(saved);
              go(4);
            }}
          />
        )}
        {step === 4 && (
          <StepTime
            goal={goal}
            onBack={() => go(3)}
            onDone={(saved) => {
              setGoal(saved);
              go(5);
            }}
          />
        )}
        {step === 5 && <StepPlan goal={goal} onPlanned={setGoal} onBack={() => go(4)} onNext={() => go(6)} />}
        {step === 6 &&
          (goal.draftPlan?.milestones?.length > 0 ? (
            <StepReview goal={goal} onBack={() => go(5)} onLocked={onLocked} onGoalChange={setGoal} />
          ) : (
            <StepPlan goal={goal} onPlanned={setGoal} onBack={() => go(4)} onNext={() => go(6)} />
          ))}
      </section>
    </AppShell>
  );
};

export default GoalSetup;
