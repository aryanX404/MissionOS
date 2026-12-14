import { useEffect, useState } from "react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import ProgressBar from "../../components/ui/ProgressBar";
import BarChart from "../../components/charts/BarChart";
import ui from "../../components/ui/ui.module.css";
import styles from "./Analytics.module.css";
import { getAnalytics } from "../../services/statsService";
import { getCategory } from "../../constants/goals";
import { formatDay } from "../../utils/date";
import { formatMoney, moodEmoji } from "../../utils/format";

const RANGES = [7, 30, 90];

// A small stat tile: big number + label.
const Stat = ({ value, label }) => (
  <div className={ui.card}>
    <div className={ui.stat}>
      <span className={ui.statValue}>{value}</span>
      <span className={ui.statLabel}>{label}</span>
    </div>
  </div>
);

const Analytics = () => {
  const [range, setRange] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAnalytics(range)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [range]);

  const header = (
    <PageHeader title="Analytics" subtitle="How your missions, habits, mood and money are trending.">
      {RANGES.map((r) => (
        <button key={r} className={r === range ? ui.btn : ui.btnGhost} onClick={() => setRange(r)}>
          {r}d
        </button>
      ))}
    </PageHeader>
  );

  if (!data) {
    return (
      <AppShell>
        {header}
        {error ? <p className={ui.error}>{error}</p> : <p className={ui.loading}>CRUNCHING NUMBERS...</p>}
      </AppShell>
    );
  }

  const { totals, series, goals, habits, spendByCategory } = data;
  const label = (day) => formatDay(day);

  return (
    <AppShell>
      {header}

      <div className={ui.stack}>
        <div className={ui.grid4}>
          <Stat value={`${totals.missionCompletionRate}%`} label={`Tasks done (${totals.tasksDone}/${totals.tasksTotal})`} />
          <Stat value={`${totals.habitCompletionRate}%`} label="Habit completion" />
          <Stat value={`🔥 ${totals.currentStreak}`} label={`Streak · best ${totals.bestStreak}`} />
          <Stat value={totals.xp} label={`XP earned (${range} days)`} />
        </div>

        <div className={ui.grid2}>
          <div className={ui.card}>
            <h3 className={ui.cardTitle}>MISSION COMPLETION</h3>
            <BarChart
              max={100}
              emptyText="Complete mission tasks to see this chart."
              data={series.map((d) => ({
                label: label(d.day),
                value: d.missionPercentage,
                display: d.tasksTotal ? `${d.missionPercentage}% · ${d.tasksDone}/${d.tasksTotal} tasks` : "No mission",
              }))}
            />
          </div>

          <div className={ui.card}>
            <h3 className={ui.cardTitle}>HABITS DONE PER DAY</h3>
            <BarChart
              max={Math.max(1, series[0]?.habitsTotal || 1)}
              emptyText="Tick habits to see this chart."
              data={series.map((d) => ({
                label: label(d.day),
                value: d.habitsDone,
                display: `${d.habitsDone}/${d.habitsTotal} habits`,
              }))}
            />
          </div>

          <div className={ui.card}>
            <h3 className={ui.cardTitle}>
              MOOD
              <span className={ui.muted}>
                avg {totals.averageMood ? `${moodEmoji(totals.averageMood)} ${totals.averageMood}/5` : "—"}
              </span>
            </h3>
            <BarChart
              max={5}
              emptyText="Write journal entries to track your mood."
              data={series.map((d) => ({
                label: label(d.day),
                value: d.mood,
                display: d.mood ? `${moodEmoji(d.mood)} ${d.mood}/5` : "No entry",
              }))}
            />
          </div>

          <div className={ui.card}>
            <h3 className={ui.cardTitle}>
              SPENDING
              <span className={ui.muted}>{formatMoney(totals.totalSpent, totals.currency)} total</span>
            </h3>
            <BarChart
              emptyText="Add expenses in Finance to see this chart."
              data={series.map((d) => ({
                label: label(d.day),
                value: d.spent,
                display: formatMoney(d.spent, totals.currency),
              }))}
            />
          </div>
        </div>

        <div className={ui.grid3}>
          <div className={ui.card}>
            <h3 className={ui.cardTitle}>
              GOALS
              <span className={ui.muted}>
                {goals.active} active · {goals.completed} done
              </span>
            </h3>
            {goals.list.length === 0 ? (
              <p className={ui.empty}>No goals yet.</p>
            ) : (
              <div className={styles.rows}>
                {goals.list.map((g) => (
                  <div key={g.id} className={styles.row}>
                    <div className={ui.spread}>
                      <span>{g.title}</span>
                      <span className={ui.muted}>{g.progress}%</span>
                    </div>
                    <ProgressBar value={g.progress} height={6} />
                    <small className={ui.muted}>{getCategory(g.category).title}</small>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={ui.card}>
            <h3 className={ui.cardTitle}>HABIT CONSISTENCY</h3>
            {habits.length === 0 ? (
              <p className={ui.empty}>No habits yet.</p>
            ) : (
              <div className={styles.rows}>
                {habits.map((h) => (
                  <div key={h.id} className={styles.row}>
                    <div className={ui.spread}>
                      <span>{h.name}</span>
                      <span className={ui.muted}>{h.rate}%</span>
                    </div>
                    <ProgressBar value={h.rate} height={6} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={ui.card}>
            <h3 className={ui.cardTitle}>SPENDING BY CATEGORY</h3>
            {spendByCategory.length === 0 ? (
              <p className={ui.empty}>No expenses in this period.</p>
            ) : (
              <div className={styles.rows}>
                {spendByCategory.map((c) => (
                  <div key={c.category} className={styles.row}>
                    <div className={ui.spread}>
                      <span>{c.category}</span>
                      <span className={ui.muted}>{formatMoney(c.amount, totals.currency)}</span>
                    </div>
                    <ProgressBar value={(c.amount / spendByCategory[0].amount) * 100} height={6} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};

export default Analytics;
