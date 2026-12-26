import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, ChevronRight, Flame, X } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import styles from "./Dashboard.module.css";
import ui from "../../components/ui/ui.module.css";
import MissionCard from "../../components/missions/MissionCard";
import HabitChips from "../../components/habits/HabitChips";
import MiddayCard from "./MiddayCard";
import TodayPanel from "./TodayPanel";
import LightDay from "./LightDay";
import WeekCard from "../../components/plan/WeekCard";
import MilestoneMoment from "../../components/plan/MilestoneMoment";
import { inSetup } from "../../utils/goals";
import { getMidday } from "../../services/aiService";
import { load } from "../../utils/cache";
import useCached from "../../hooks/useCached";
import {
  getTodayMissions,
  planToday,
  lightDay,
  setRestDay,
} from "../../services/missionService";
import { showToast } from "../../utils/toast";
import { flushOutbox, sendOrQueue } from "../../utils/outbox";
import useOnline from "../../hooks/useOnline";
import PushSwitch from "../../components/notifications/PushSwitch";
import InstallHint from "../../components/ui/InstallHint";
import { todayCacheKey } from "../../utils/habitStore";
import { computeProgress } from "../../utils/progress";
import { countTasks, hasOpen, statusOf } from "../../utils/tasks";
import { flagOnce, hasFlag, setFlag } from "../../utils/flags";

// "Monday, 14 December"
const longDate = (date = new Date()) => {
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" });
  const dayMonth = date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return `${weekday}, ${dayMonth}`;
};

// Where the goal is now: "Milestone 2 of 5: Navigating travel"
const stageLine = (goal) => {
  const phases = goal?.phases || [];
  if (!phases.length) return "";
  let at;
  if (goal.planStatus === "locked") {
    // Locked plans move with their milestones, others with finished tasks.
    at = phases.findIndex((p) => p.status === "active");
    if (at === -1) at = phases.findIndex((p) => p.status !== "completed");
  } else {
    const p = computeProgress(phases, goal.tasksDone);
    at = p.complete ? -1 : p.currentIndex;
  }
  if (at === -1) return "Every milestone complete";
  return `Milestone ${at + 1} of ${phases.length}: ${phases[at].title}`;
};

// Ticks made offline are sent first, so the fresh plan already has them.
const fetchToday = () => flushOutbox().then(getTodayMissions);

// Today: habits, then the plan made at 05:00 grouped by goal, hardest goal first.
const Dashboard = () => {
  const [data, setData, { loading, error, refresh }] = useCached(todayCacheKey(), fetchToday);
  const [planning, setPlanning] = useState(false);
  const [lightOpen, setLightOpen] = useState(false);
  const [lightening, setLightening] = useState(false);
  const navigate = useNavigate();
  const [planError, setPlanError] = useState("");
  const online = useOnline();
  const day = data?.day;

  // Apply a change to one mission (MissionCard sends an updater function).
  const updateMission = (missionId, updater) =>
    setData((prev) => ({
      ...prev,
      missions: prev.missions.map((m) => (m._id === missionId ? { ...updater(m), goal: m.goal } : m)),
    }));

  // "Done" on the panel's next task; put back with a toast if it can't be saved.
  const finishTask = async ({ mission, task }) => {
    const change = (status) =>
      updateMission(mission._id, (m) => ({
        ...m,
        tasks: m.tasks.map((t) => (t._id === task._id ? { ...t, status, completed: status === "done" } : t)),
      }));
    change("done");
    try {
      await sendOrQueue("task", `task:${task._id}`, { missionId: mission._id, taskId: task._id, status: "done" });
    } catch (err) {
      change("todo");
      showToast(`Couldn't save that change. ${err.message}`);
    }
  };

  // Before 05:00: today's plan now instead of waiting for it.
  const handlePlanNow = async () => {
    try {
      setPlanning(true);
      setPlanError("");
      await planToday();
      await refresh();
    } catch (err) {
      setPlanError(err.message);
    } finally {
      setPlanning(false);
    }
  };

  // "Light day": the user saw what it does to the rest of the week first.
  const handleLight = async (mode) => {
    try {
      setLightening(true);
      await lightDay(mode);
      await refresh();
      setLightOpen(false);
      showToast(mode === "rest" ? "Rest day. Your streak is safe." : "Lighter plan for today.");
    } catch (err) {
      showToast(err.message);
    } finally {
      setLightening(false);
    }
  };

  // A week card changed: replace it, or reload Today when tasks depend on it.
  const handleWeekChange = (goalId) => (card, { reload, progress } = {}) => {
    if (reload) {
      refresh();
      return;
    }
    setData((prev) => ({
      ...prev,
      weekCards: prev.weekCards.map((c) => (c.goalId === goalId ? card : c)),
      goals: progress == null ? prev.goals : prev.goals.map((g) => (String(g._id) === goalId ? { ...g, progress } : g)),
    }));
  };

  const handleRest = async (rest) => {
    setData((prev) => ({ ...prev, rest }));
    try {
      await setRestDay(rest);
      if (rest) showToast("Rest day. Your streak is safe.");
    } catch (err) {
      setData((prev) => ({ ...prev, rest: !rest }));
      showToast(err.message);
    }
  };

  // Between midnight and 05:00 the list is still yesterday's.
  const waiting = Boolean(data?.waiting);
  // A "No time" day shows only what's already done or added by hand.
  const noTime = data?.marked?.amount === "none";
  const missions = (data?.missions || []).filter((m) => !noTime || m.tasks.some((t) => statusOf(t) !== "moved"));
  const goals = data?.goals || [];
  const habits = data?.habits || [];
  // Evening habits come last in the row.
  const habitRow = [...habits].sort((a, b) => (a.timeOfDay === "evening") - (b.timeOfDay === "evening"));
  const openMinutes = missions
    .flatMap((m) => m.tasks)
    .filter((t) => statusOf(t) === "todo" && !t.addedByUser)
    .reduce((sum, t) => sum + (t.minutes || 0), 0);
  const doneMinutes = missions
    .flatMap((m) => m.tasks)
    .filter((t) => statusOf(t) === "done")
    .reduce((sum, t) => sum + (t.minutes || 0), 0);
  const weekSeenKey = data?.week ? `week-seen-${data.week.start}` : "";
  const [weekHidden, setWeekHidden] = useState(false);
  const showWeekBanner = Boolean(weekSeenKey) && goals.length > 0 && !weekHidden && !hasFlag(weekSeenKey);
  const goalById = new Map(goals.map((g) => [String(g._id), g]));
  // The server sends the hardest goal first; finished goals go to the bottom.
  const sorted = [...missions].sort((a, b) => hasOpen(b) - hasOpen(a));

  // The first open task, in the order they're listed (one still being saved can wait).
  const next = sorted
    .flatMap((mission) => mission.tasks.map((task) => ({ mission, task })))
    .find(({ task }) => statusOf(task) === "todo" && !String(task._id).startsWith("temp-"));
  const canLighten = Boolean(data) && !waiting && !data.rest && !data.light && !data.marked;

  const { done, total } = countTasks(missions.flatMap((m) => m.tasks));
  const dayComplete = total > 0 && done === total;

  // One streak for everything: a day counts when any task or habit is done.
  const activeNow = done > 0 || habits.some((h) => h.doneToday);
  const streakBefore = data ? data.streak - (data.activeToday ? 1 : 0) : 0;
  const streak = waiting ? data.streak : streakBefore + (activeNow ? 1 : 0);

  // Confetti once per day, the moment the day becomes complete.
  const [celebrate, setCelebrate] = useState(false);
  const [wasComplete, setWasComplete] = useState(dayComplete);
  if (dayComplete !== wasComplete) {
    setWasComplete(dayComplete);
    if (dayComplete && !waiting && day && flagOnce(`day-complete-${day}`)) setCelebrate(true);
  }

  // Midday check-in (Settings): asked for once, the first open after 13:00.
  const middayKey = data?.middayDue && !data.midday ? `midday:${day}` : null;
  useEffect(() => {
    if (!middayKey) return;
    load(middayKey, getMidday)
      .then(({ midday }) => midday && setData((prev) => ({ ...prev, midday })))
      .catch(() => {});
  }, [middayKey, setData]);

  const [pushHintHidden, setPushHintHidden] = useState(() => hasFlag("push-hint"));
  const cards = data?.weekCards || [];
  const askCards = cards.filter((c) => c.type !== "week");
  const weekList = (list) =>
    list.length > 0 && (
      <div className={styles.weeks}>
        {list.map((card) => (
          <WeekCard
            key={`${card.week._id}-${card.type}`}
            card={card}
            goalTitle={goalById.get(card.goalId)?.title || "Goal"}
            onChange={handleWeekChange(card.goalId)}
            onTalk={() => navigate(`/goals/${card.goalId}?chat=1`)}
            compact
          />
        ))}
      </div>
    );

  return (
    <AppShell>
      <div className={styles.head}>
        <div className={styles.titleRow}>
          <div>
            <h1 className={styles.title}>{waiting && missions.length > 0 ? "Last night" : "Today"}</h1>
            <p className={styles.date}>{longDate()}</p>
          </div>
          <div className={styles.titleActions}>
            {data && streak > 0 && (
              <span className={`num ${styles.streak}`} title="Days in a row with a task or habit done">
                <Flame size={16} aria-hidden="true" /> {streak}
                <span className={styles.srOnly}> day streak</span>
              </span>
            )}
            <Link className={styles.calendarBtn} to="/calendar" aria-label="Calendar" title="Open the calendar">
              <Calendar size={22} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {showWeekBanner && (
        <div className={styles.banner} role="status">
          <Link to="/review" onClick={() => setFlag(weekSeenKey)} className={styles.bannerLink}>
            Your week in review is ready
          </Link>
          <button
            className={styles.bannerClose}
            onClick={() => {
              setFlag(weekSeenKey);
              setWeekHidden(true);
            }}
            aria-label="Dismiss"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* A day marked on the calendar: no tasks, or a shorter plan. */}
      {data?.marked?.amount === "none" && (
        <div className={styles.noTime} role="status">
          <p className={styles.noTimeTitle}>No tasks today, enjoy.</p>
          <p className={styles.noTimeText}>
            You marked today as {data.marked.words}. The rest of the week is planned around it.{" "}
            <Link to="/calendar">Change</Link>
          </p>
        </div>
      )}
      {data?.marked && data.marked.amount !== "none" && (
        <p className={styles.makeUp}>
          Today: {data.marked.words}, so the plan is shorter. <Link to="/calendar">Change</Link>
        </p>
      )}

      {data?.light && !data.rest && (
        <p className={styles.rest} role="status">
          Light day ({data.light.mode === "half" ? "about half" : "15 minutes"}).
          {data.light.dropped > 0 && " The rest of the week gets a little more to make up."}
        </p>
      )}
      {data?.rest && (
        <div className={styles.rest} role="status">
          <span>Rest day. Your streak is safe; open tasks wait for tomorrow.</span>
          <button className={styles.textBtn} onClick={() => handleRest(false)}>
            Undo
          </button>
        </div>
      )}

      {data?.midday?.state === "shown" && (
        <MiddayCard
          midday={data.midday}
          missions={missions}
          onDone={(midday) => setData((prev) => ({ ...prev, midday }))}
          onApplied={refresh}
        />
      )}

      {(!online || error === "You're offline.") && (
        <p className={styles.offline} role="status">
          Offline. This is your saved plan; ticks sync when you&apos;re back online.
        </p>
      )}

      {/* Offline with a saved plan isn't an error: the plan is on screen. */}
      {((error && !data) || planError) && <p className={ui.error}>{planError || error}</p>}

      {loading && <TodaySkeleton />}

      {/* Phone: one column (panel, habits, tasks, the rest). Desktop: tasks on
          the left, habits and weeks beside them. */}
      <div className={styles.columns}>
        <div className={styles.top}>
          {/* Weeks waiting for an answer come first: on a Monday the week is
              accepted before the day is planned. */}
          {weekList(askCards)}

          {waiting && (
            <section className={styles.waiting} aria-busy={planning}>
              <div>
                <h2 className={styles.waitingTitle}>Your new plan lands at 5 AM</h2>
                <p className={styles.waitingText}>
                  {missions.length > 0
                    ? "Finished something late? Tick it below and the plan will know."
                    : "It'll be here when you wake up."}
                </p>
              </div>
              <button className={ui.btnGhost} onClick={handlePlanNow} disabled={planning}>
                {planning ? "Planning…" : "Plan it now"}
              </button>
            </section>
          )}

          {data?.nudge && next && !data.rest && (
            <section className={styles.nudge}>
              <h2 className={styles.waitingTitle}>{data.nudge.title}</h2>
              <p>{data.nudge.body}</p>
            </section>
          )}

          {total > 0 && (
            <TodayPanel
              day={day}
              done={done}
              total={total}
              minutesLeft={openMinutes}
              minutesDone={doneMinutes}
              streak={streak}
              habits={{ done: habits.filter((h) => h.doneToday).length, total: habits.length }}
              next={next}
              onDone={() => finishTask(next)}
              celebrate={celebrate}
            />
          )}

          {goals
            .filter((g) => g.celebrate?.milestone)
            .map((g) => (
              <MilestoneMoment
                key={`m-${g._id}`}
                goalId={g._id}
                goalTitle={g.title}
                celebrate={g.celebrate}
                onDone={() => setData((prev) => ({ ...prev, goals: prev.goals.map((x) => (x._id === g._id ? { ...x, celebrate: null } : x)) }))}
              />
            ))}
        </div>

        <div className={styles.tasks}>
          {data && goals.length === 0 && (
            <div className={ui.empty}>
              <p>Add a goal and your daily tasks show up here.</p>
              <Link className={ui.btn} to="/goals/new">
                Add goal
              </Link>
            </div>
          )}

          <div className={styles.groups}>
            {sorted.map((mission) => (
              <MissionCard
                key={mission._id}
                mission={mission}
                stage={stageLine(goalById.get(String(mission.goal._id)))}
                onChange={(updater) => updateMission(mission._id, updater)}
              />
            ))}
          </div>

          {/* The quiet end of the list */}
          {canLighten && next && !lightOpen && (
            <button className={styles.lighten} onClick={() => setLightOpen(true)}>
              Need a lighter day?
            </button>
          )}
          {lightOpen && !data?.rest && !data?.light && (
            <LightDay
              day={day}
              openMinutes={openMinutes}
              next={next?.task}
              busy={lightening}
              onConfirm={handleLight}
              onCancel={() => setLightOpen(false)}
            />
          )}
        </div>

        <div className={styles.side}>
          {data && (
            <div className={styles.habits}>
              <HabitChips habits={habitRow} />
            </div>
          )}

          <div className={styles.more}>
            {/* Goals still in setup get no tasks until their plan is locked. */}
            {goals.filter(inSetup).map((g) => (
              <Link key={g._id} className={styles.rowLink} to={`/goals/${g._id}/setup`}>
                <span>
                  Finish setting up <strong>{g.title}</strong>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            ))}

            {data && goals.length > 0 && !showWeekBanner && (
              <Link className={styles.rowLink} to="/review">
                <span>Last week&apos;s review</span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            )}

            {data && missions.length > 0 && !pushHintHidden && (
              <PushSwitch
                onDismiss={() => {
                  setFlag("push-hint");
                  setPushHintHidden(true);
                }}
              />
            )}

            <InstallHint />
          </div>
        </div>
      </div>
    </AppShell>
  );
};

const TodaySkeleton = () => (
  <div className={styles.groups} aria-busy="true" aria-label="Loading today">
    {/* Shows only if loading takes a while (the first open of the day makes the plan). */}
    <p className={styles.making}>Making today&apos;s plan…</p>
    <span className={ui.skeleton} style={{ width: 220, height: 36 }} />
    {[0, 1].map((i) => (
      <div key={i} className={styles.skeletonCard}>
        <span className={ui.skeleton} style={{ width: "45%", height: 18 }} />
        {[0, 1, 2].map((j) => (
          <span key={j} className={ui.skeleton} style={{ width: `${85 - j * 12}%`, height: 14 }} />
        ))}
      </div>
    ))}
  </div>
);

export default Dashboard;
