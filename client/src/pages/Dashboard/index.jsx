import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import styles from "./Dashboard.module.css";
import ui from "../../components/ui/ui.module.css";
import MissionCard from "../../components/missions/MissionCard";
import HabitChips from "../../components/habits/HabitChips";
import ProgressBar from "../../components/ui/ProgressBar";
import Confetti from "../../components/ui/Confetti";
import EndOfDay from "./EndOfDay";
import MiddayCard from "./MiddayCard";
import { getMidday } from "../../services/aiService";
import { load } from "../../utils/cache";
import useCached from "../../hooks/useCached";
import { getTodayMissions, planToday } from "../../services/missionService";
import { onPlanLoaded } from "../../utils/planNotifications";
import { todayCacheKey } from "../../utils/habitStore";
import { computeProgress, phaseLine } from "../../utils/progress";
import { countTasks, statusOf } from "../../utils/tasks";
import { flagOnce, hasFlag, setFlag } from "../../utils/flags";

// "Mon, 14 Dec"
const shortDate = (date = new Date()) => {
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short" });
  const dayMonth = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${weekday}, ${dayMonth}`;
};

const doneCount = (tasks) => tasks.filter((t) => statusOf(t) === "done").length;

// Remember, per goal, how many finished tasks came from before today, so
// progress can be recalculated instantly as today's tasks are ticked.
const prepare = (data) => {
  const doneToday = new Map(data.missions.map((m) => [String(m.goal._id), doneCount(m.tasks)]));
  return {
    ...data,
    goals: data.goals.map((g) => {
      const today = doneToday.get(String(g._id)) || 0;
      return { ...g, doneBefore: Math.max(0, (g.tasksDone ?? today) - today) };
    }),
  };
};

const fetchToday = () =>
  getTodayMissions().then((result) => {
    if (result.missions.length) onPlanLoaded(result.day, result.missions);
    return prepare(result);
  });

// The hour now, updated every minute (for the end-of-day card).
const useHour = () => {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 60000);
    return () => clearInterval(timer);
  }, []);
  return hour;
};

// Today: habits, then the plan made at 06:00 grouped by goal.
const Dashboard = () => {
  const [data, setData, { loading, error, refresh }] = useCached(todayCacheKey(), fetchToday);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState("");
  const hour = useHour();
  const day = data?.day;
  const [bannerHidden, setBannerHidden] = useState(() => hasFlag(`plan-banner-${day || ""}`));

  // Apply a change to one mission (MissionCard sends an updater function).
  const updateMission = (missionId, updater) =>
    setData((prev) => ({
      ...prev,
      missions: prev.missions.map((m) => (m._id === missionId ? { ...updater(m), goal: m.goal } : m)),
    }));

  const handlePlanNow = async () => {
    try {
      setPlanning(true);
      const result = await planToday();
      setData((prev) => prepare({ ...prev, missions: result.missions, waiting: false }));
    } catch (err) {
      setPlanError(err.message);
    } finally {
      setPlanning(false);
    }
  };

  const missions = data?.missions || [];
  const goals = data?.goals || [];
  const habits = data?.habits || [];
  const goalById = new Map(goals.map((g) => [String(g._id), g]));
  // Keep goals in the order they were created.
  const order = new Map(goals.map((g, i) => [String(g._id), i]));
  const sorted = [...missions].sort((a, b) => (order.get(a.goal._id) ?? 99) - (order.get(b.goal._id) ?? 99));

  const { done, total } = countTasks(missions.flatMap((m) => m.tasks));
  const dayComplete = total > 0 && done === total;

  // One streak for everything: a day counts when any task or habit is done.
  const activeNow = done > 0 || habits.some((h) => h.doneToday);
  const streakBefore = data ? data.streak - (data.activeToday ? 1 : 0) : 0;
  const streak = streakBefore + (activeNow ? 1 : 0);

  // Confetti once per day, the moment the day becomes complete.
  const [celebrate, setCelebrate] = useState(false);
  const [wasComplete, setWasComplete] = useState(dayComplete);
  if (dayComplete !== wasComplete) {
    setWasComplete(dayComplete);
    if (dayComplete && day && flagOnce(`day-complete-${day}`)) setCelebrate(true);
  }

  // Midday check-in (Settings): asked for once, the first open after 13:00.
  const middayKey = data?.middayDue && !data.midday ? `midday:${day}` : null;
  useEffect(() => {
    if (!middayKey) return;
    load(middayKey, getMidday)
      .then(({ midday }) => midday && setData((prev) => ({ ...prev, midday })))
      .catch(() => {});
  }, [middayKey, setData]);

  const showBanner = !bannerHidden && day && hour >= 6 && missions.length > 0 && !hasFlag(`plan-banner-${day}`);
  const hideBanner = () => {
    setFlag(`plan-banner-${day}`);
    setBannerHidden(true);
  };

  return (
    <AppShell>
      <div className={styles.head}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>Today · {shortDate()}</h1>
          {data && streak > 0 && (
            <span className={`num ${styles.streak}`} title="Days in a row with a task or habit done">
              🔥 {streak}
              <span className={styles.srOnly}> day streak</span>
            </span>
          )}
        </div>
        {data?.message && <p className={styles.message}>{data.message}</p>}
        {total > 0 && (
          <div className={styles.summary}>
            <span>
              <span className="num">{done}</span> of <span className="num">{total}</span> done
            </span>
            <ProgressBar value={(done / total) * 100} height={6} label="Today's tasks done" />
          </div>
        )}
      </div>

      {showBanner && (
        <div className={styles.banner} role="status">
          <span>Your plan for today is ready.</span>
          <button className={styles.bannerClose} onClick={hideBanner} aria-label="Dismiss">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {dayComplete && (
        <div className={styles.dayComplete}>
          {celebrate && <Confetti />}
          <strong>Day complete</strong>
          <span>
            {" · 🔥 "}
            <span className="num">{streak}</span>-day streak
          </span>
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

      {(error || planError) && <p className={ui.error}>{error || planError}</p>}

      {loading && <TodaySkeleton />}

      {data && <HabitChips habits={habits} />}

      {data && goals.length === 0 && (
        <div className={ui.empty}>
          <p>No goals yet</p>
          <Link className={ui.btn} to="/goals?new=1">
            Add goal
          </Link>
        </div>
      )}

      {data && goals.length > 0 && missions.length === 0 && data.waiting && (
        <div className={ui.empty}>
          <p>Your plan for today comes at {data.planAt}.</p>
          <button className={ui.btn} onClick={handlePlanNow} disabled={planning}>
            {planning ? "Planning…" : "Plan now"}
          </button>
        </div>
      )}

      <div className={styles.groups}>
        {sorted.map((mission) => {
          const goal = goalById.get(String(mission.goal._id));
          const tasksDone = (goal?.doneBefore || 0) + doneCount(mission.tasks);
          const hasPhases = goal?.phases?.length > 0;
          return (
            <MissionCard
              key={mission._id}
              mission={mission}
              progress={hasPhases ? computeProgress(goal.phases, tasksDone).progress : undefined}
              phase={hasPhases ? phaseLine(goal.phases, tasksDone) : ""}
              onChange={(updater) => updateMission(mission._id, updater)}
            />
          );
        })}
      </div>

      {data && hour >= 20 && missions.length > 0 && (
        <EndOfDay day={data.day} missions={sorted} note={data.note} onMissionChange={updateMission} setData={setData} />
      )}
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
