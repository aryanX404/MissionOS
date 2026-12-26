import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Flame } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import styles from "./Dashboard.module.css";
import ui from "../../components/ui/ui.module.css";
import TodayPanel from "../../components/dashboard/TodayPanel";
import HudCard from "../../components/dashboard/HudCard";
import MissionCard from "../../components/missions/MissionCard";
import ProgressBar from "../../components/ui/ProgressBar";
import { getDashboard } from "../../services/statsService";
import { toggleHabit } from "../../services/habitService";
import { toggleTask } from "../../services/missionService";
import { formatMoney, moodEmoji } from "../../utils/format";
import { formatDay } from "../../utils/date";
import { summarize } from "./summarize";

const Dashboard = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDashboard()
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  // A task was ticked: swap in the updated mission and recompute today's totals.
  const handleMissionChange = (updated) => {
    setData((prev) => summarize(prev, prev.missions.map((m) => (m._id === updated._id ? updated : m))));
  };

  const handleCompleteTask = async (mission, task) => {
    try {
      handleMissionChange(await toggleTask(mission._id, task._id, true));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleHabit = async (habitId) => {
    try {
      const updated = await toggleHabit(habitId);
      setData((prev) =>
        summarize(
          {
            ...prev,
            habits: prev.habits.map((h) =>
              h.id === habitId ? { ...h, doneToday: updated.doneToday, streak: updated.streak } : h,
            ),
          },
          prev.missions,
        ),
      );
    } catch (err) {
      setError(err.message);
    }
  };

  if (error && !data) {
    return (
      <AppShell>
        <p className={ui.error}>{error}</p>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <p className={ui.loading}>Preparing today's missions...</p>
      </AppShell>
    );
  }

  const { finance, habits, goals, mood } = data;
  const budgetTone = finance.budgetUsed > 100 ? "danger" : finance.budgetUsed > 80 ? "warn" : "accent";

  return (
    <AppShell>
      <TodayPanel data={data} onCompleteTask={handleCompleteTask} />

      {error && <p className={ui.error}>{error}</p>}

      <div className={styles.grid}>
        {/* Daily missions, one block per goal */}
        <HudCard title="Daily missions">
          {data.missions.length === 0 ? (
            <div className={ui.empty}>
              <p>
                {goals.length
                  ? "Your goal needs a roadmap first. MissionOS then plans a few tasks for every day."
                  : "Create a goal and generate its roadmap. MissionOS then plans a few tasks for every day."}
              </p>
              <button className={ui.btn} onClick={() => navigate(goals.length ? `/goals/${goals[0].id}` : "/goals")}>
                {goals.length ? `Open ${goals[0].title}` : "Create a goal"}
              </button>
            </div>
          ) : (
            <div className={styles.missions}>
              {data.missions.map((mission) => (
                <MissionCard key={mission._id} mission={mission} onChange={handleMissionChange} />
              ))}
            </div>
          )}
        </HudCard>

        <div className={ui.stack}>
          {/* Habits */}
          <HudCard title="Habits" status={`${habits.filter((h) => h.doneToday).length}/${habits.length} today`}>
            {habits.length === 0 ? (
              <div className={ui.empty}>
                <p>No habits yet.</p>
                <button className={ui.btnGhost} onClick={() => navigate("/habits")}>
                  Add a habit
                </button>
              </div>
            ) : (
              <div className={ui.list}>
                {habits.map((habit) => (
                  <div key={habit.id} className={ui.listItem}>
                    <button
                      className={habit.doneToday ? ui.checked : ui.check}
                      onClick={() => handleHabit(habit.id)}
                      aria-label={`Toggle ${habit.name}`}
                    >
                      {habit.doneToday && <Check size={14} strokeWidth={3} />}
                    </button>
                    <span className={styles.grow}>{habit.name}</span>
                    <span className={`${ui.muted} ${ui.streak}`} title="Current streak">
                      <Flame size={14} data-off={habit.streak === 0} /> {habit.streak}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </HudCard>

          {/* Goals */}
          <HudCard title="Goals" status={`${goals.length} active`}>
            {goals.length === 0 ? (
              <div className={ui.empty}>
                <p>No active goals.</p>
                <button className={ui.btnGhost} onClick={() => navigate("/goals")}>
                  Create a goal
                </button>
              </div>
            ) : (
              <div className={styles.goals}>
                {goals.slice(0, 5).map((goal) => (
                  <button key={goal.id} className={styles.goal} onClick={() => navigate(`/goals/${goal.id}`)}>
                    <div className={ui.spread}>
                      <span>{goal.title}</span>
                      <span className={goal.behindSchedule ? ui.pillWarn : ui.muted}>
                        {goal.behindSchedule ? "Behind" : `${goal.progress}%`}
                      </span>
                    </div>
                    <ProgressBar value={goal.progress} tone={goal.behindSchedule ? "warn" : "accent"} />
                  </button>
                ))}
              </div>
            )}
          </HudCard>

          {/* Finance */}
          <HudCard title="Finance" status="This month">
            <div className={ui.stack}>
              <div className={ui.grid2}>
                <div className={ui.stat}>
                  <span className={ui.statValue}>{formatMoney(finance.spent, finance.currency)}</span>
                  <span className={ui.statLabel}>Spent</span>
                </div>
                <div className={ui.stat}>
                  <span className={ui.statValue}>{formatMoney(finance.income, finance.currency)}</span>
                  <span className={ui.statLabel}>Income</span>
                </div>
              </div>

              {finance.budget > 0 ? (
                <div className={ui.stack} style={{ gap: 8 }}>
                  <ProgressBar value={finance.budgetUsed} tone={budgetTone} />
                  <span className={ui.muted}>
                    {finance.budgetUsed}% of {formatMoney(finance.budget, finance.currency)} budget
                  </span>
                </div>
              ) : (
                <span className={ui.muted}>Set a monthly budget in Settings to track it here.</span>
              )}

              <button className={ui.btnGhost} onClick={() => navigate("/finance")}>
                Open finance
              </button>
            </div>
          </HudCard>

          {/* Journal + coach */}
          <HudCard title="Journal">
            <div className={ui.stack}>
              <div className={ui.grid2}>
                <div className={ui.stat}>
                  <span className={ui.statValue}>
                    {mood.average !== null ? `${moodEmoji(mood.average)} ${mood.average}` : "—"}
                  </span>
                  <span className={ui.statLabel}>Average mood, 7 days</span>
                </div>
                <div className={ui.stat}>
                  <span className={ui.statValue}>{mood.latest ? formatDay(mood.latest.day) : "—"}</span>
                  <span className={ui.statLabel}>Last entry</span>
                </div>
              </div>

              <div className={ui.row}>
                <button className={ui.btnGhost} onClick={() => navigate("/journal")}>
                  Write entry
                </button>
                <button className={ui.btnGhost} onClick={() => navigate("/ai-coach")}>
                  Ask AI coach
                </button>
              </div>
            </div>
          </HudCard>
        </div>
      </div>
    </AppShell>
  );
};

export default Dashboard;
