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
  <div className={ui.stat}>
    <span className={ui.statValue}>{value}</span>
    <span className={ui.statLabel}>{label}</span>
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
      <div className={ui.segmented} role="group" aria-label="Time range">
        {RANGES.map((r) => (
          <button key={r} aria-pressed={r === range} onClick={() => setRange(r)}>
            {r} days
          </button>
        ))}
      </div>
    </PageHeader>
  );

  if (!data) {
    return (
      <AppShell>
        {header}
        {error ? <p className={ui.error}>{error}</p> : <p className={ui.loading}>Loading analytics...</p>}
      </AppShell>
    );
  }

  const { totals, series, goals, habits, spendByCategory } = data;
  const label = (day) => formatDay(day);

  return (
    <AppShell>
      {header}

      <div className={ui.stack}>
        <div className={ui.stats}>
          <Stat value={`${totals.missionCompletionRate}%`} label={`Tasks done, ${totals.tasksDone} of ${totals.tasksTotal}`} />
          <Stat value={`${totals.habitCompletionRate}%`} label="Habit completion" />
          <Stat value={totals.currentStreak} label={`Day streak, best ${totals.bestStreak}`} />
          <Stat value={totals.xp} label={`XP earned in ${range} days`} />
        </div>

        <div className={ui.grid2}>
          <div className={ui.card}>
            <h3 className={ui.cardTitle}>Mission completion</h3>
            <BarChart
              max={100}
              topLabel="100%"
              emptyText="Complete mission tasks to see this chart."
              data={series.map((d) => ({
                label: label(d.day),
                value: d.missionPercentage,
                display: d.tasksTotal ? `${d.missionPercentage}%, ${d.tasksDone}/${d.tasksTotal} tasks` : "No mission",
              }))}
            />
          </div>

          <div className={ui.card}>
            <h3 className={ui.cardTitle}>Habits done per day</h3>
            <BarChart
              max={Math.max(1, series[0]?.habitsTotal || 1)}
              topLabel={series[0]?.habitsTotal}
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
              Mood
              <span className={ui.muted}>
                avg {totals.averageMood ? `${moodEmoji(totals.averageMood)} ${totals.averageMood}/5` : "—"}
              </span>
            </h3>
            <BarChart
              max={5}
              topLabel="5"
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
              Spending
              <span className={ui.muted}>{formatMoney(totals.totalSpent, totals.currency)} total</span>
            </h3>
            <BarChart
              emptyText="Add expenses in Finance to see this chart."
              topLabel={formatMoney(Math.max(...series.map((d) => d.spent)), totals.currency)}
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
              Goals
              <span className={ui.muted}>
                {goals.active} active, {goals.completed} done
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
                    <ProgressBar value={g.progress} />
                    <small className={ui.muted}>{getCategory(g.category).title}</small>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={ui.card}>
            <h3 className={ui.cardTitle}>Habit consistency</h3>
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
                    <ProgressBar value={h.rate} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={ui.card}>
            <h3 className={ui.cardTitle}>Spending by category</h3>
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
                    <ProgressBar value={(c.amount / spendByCategory[0].amount) * 100} />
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
