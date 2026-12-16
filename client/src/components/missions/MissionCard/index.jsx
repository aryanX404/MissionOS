import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, RefreshCw, Plus, SkipForward, Undo2 } from "lucide-react";
import ui from "../../ui/ui.module.css";
import styles from "./MissionCard.module.css";
import RowMenu from "../../ui/RowMenu";
import { showToast } from "../../../utils/toast";
import { makeSyncQueue } from "../../../utils/syncQueue";
import { statusOf } from "../../../utils/tasks";
import {
  setTaskStatus,
  addTask,
  deleteTask,
  regenerateMission,
  restoreTasks,
} from "../../../services/missionService";

const withStatus = (task, status) => ({ ...task, status, completed: status === "done" });

const isTemp = (id) => String(id).startsWith("temp-");

// Shows "+2%" next to the goal's progress for a moment when it goes up.
const useDelta = (value) => {
  const [shown, setShown] = useState(value);
  const [delta, setDelta] = useState(null);
  if (value !== shown) {
    setShown(value);
    if (typeof value === "number" && typeof shown === "number" && value > shown) {
      setDelta({ amount: value - shown, key: (delta?.key || 0) + 1 });
    }
  }
  return [delta, () => setDelta(null)];
};

// One goal's tasks for today: checkbox, title, minutes, skip, a ⋯ menu
// (move to tomorrow, remove) and an input to add your own.
//
// Every change shows at once and is saved in the background; if saving
// fails it's undone with a toast. Remove, skip and "new tasks" can be undone
// from the toast for 5 seconds.
// `onChange(updater)` applies `updater(mission) => mission` to the parent's state.
// `progress` / `phase`: the goal's live progress and phase line (optional).
const MissionCard = ({ mission, onChange, showGoal = true, progress, phase }) => {
  const [newTask, setNewTask] = useState("");
  const [regenerating, setRegenerating] = useState(false);
  const [delta, clearDelta] = useDelta(progress);

  // The latest mission, for code that runs after a request returns.
  const missionRef = useRef(mission);
  useEffect(() => {
    missionRef.current = mission;
  });

  const [queue] = useState(makeSyncQueue);
  const tempIds = useRef(0);

  const updateTask = (taskId, change) =>
    onChange((m) => ({ ...m, tasks: m.tasks.map((t) => (t._id === taskId ? change(t) : t)) }));

  // Status changes go through a queue per task, so fast double clicks never race.
  const setStatus = (task, status) => {
    const before = statusOf(task);
    updateTask(task._id, (t) => withStatus(t, status));
    if (isTemp(task._id)) return; // saved once the task has its real id
    queue.set(
      task._id,
      before,
      status,
      (value) => setTaskStatus(mission._id, task._id, value),
      (confirmed, err) => {
        updateTask(task._id, (t) => withStatus(t, confirmed));
        showToast(`Couldn't save that change. ${err.message}`);
      },
    );
  };

  const park = (task, status, message) => {
    const before = statusOf(task);
    setStatus(task, status);
    showToast(message, { action: { label: "Undo", onClick: () => setStatus(task, before) } });
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const title = newTask.trim();
    if (!title) return;

    tempIds.current += 1;
    const tempId = `temp-${tempIds.current}`;
    setNewTask("");
    onChange((m) => ({
      ...m,
      tasks: [...m.tasks, { _id: tempId, title, minutes: 30, status: "todo", completed: false, addedByUser: true }],
    }));

    try {
      const { task } = await addTask(mission._id, { title, minutes: 30 });
      // Swap in the real id, keeping anything the user did to it meanwhile.
      const local = missionRef.current.tasks.find((t) => t._id === tempId);
      updateTask(tempId, (t) => ({ ...t, _id: task._id }));
      if (!local) {
        deleteTask(mission._id, task._id).catch(() => {});
      } else if (statusOf(local) !== "todo") {
        queue.set(task._id, "todo", statusOf(local), (value) => setTaskStatus(mission._id, task._id, value), () => {});
      }
    } catch (err) {
      onChange((m) => ({ ...m, tasks: m.tasks.filter((t) => t._id !== tempId) }));
      setNewTask(title);
      showToast(`Couldn't add the task. ${err.message}`);
    }
  };

  // Put a removed task back where it was, keeping everything else as it is now.
  const putBack = (removed, index) => {
    const tasks = [...missionRef.current.tasks];
    tasks.splice(Math.min(index, tasks.length), 0, removed);
    onChange((m) => ({ ...m, tasks }));
    return tasks;
  };

  const removeTask = async (task) => {
    const index = missionRef.current.tasks.findIndex((t) => t._id === task._id);
    const removed = missionRef.current.tasks[index] || task;
    onChange((m) => ({ ...m, tasks: m.tasks.filter((t) => t._id !== task._id) }));
    if (isTemp(task._id)) return; // handleAdd deletes it once it has an id

    showToast("Task removed", {
      action: {
        label: "Undo",
        onClick: () => {
          const tasks = putBack(removed, index);
          restoreTasks(mission._id, tasks.filter((t) => !isTemp(t._id))).catch((err) =>
            showToast(`Couldn't bring it back. ${err.message}`),
          );
        },
      },
    });

    try {
      await deleteTask(mission._id, task._id);
    } catch (err) {
      putBack(removed, index);
      showToast(`Couldn't remove the task. ${err.message}`);
    }
  };

  // New tasks right away; the toast's Undo puts the old list back.
  const regenerate = async () => {
    const before = missionRef.current;
    try {
      setRegenerating(true);
      const updated = await regenerateMission(mission._id);
      onChange((m) => ({ ...m, title: updated.title, tasks: updated.tasks }));
      showToast("New tasks for today", {
        action: {
          label: "Undo",
          onClick: () => {
            onChange((m) => ({ ...m, title: before.title, tasks: before.tasks }));
            restoreTasks(mission._id, before.tasks, before.title).catch((err) =>
              showToast(`Couldn't undo. ${err.message}`),
            );
          },
        },
      });
    } catch (err) {
      showToast(`Couldn't make new tasks. ${err.message}`);
    } finally {
      setRegenerating(false);
    }
  };

  const open = mission.tasks.filter((t) => ["todo", "done"].includes(statusOf(t)));
  const done = open.filter((t) => statusOf(t) === "done").length;
  const complete = open.length > 0 && done === open.length;
  const goal = mission.goal;
  const goalProgress = typeof progress === "number" ? progress : goal?.progress;

  return (
    <section
      className={complete ? `${styles.mission} ${styles.complete}` : styles.mission}
      aria-label={goal?.title || "Today's tasks"}
    >
      <div className={styles.head}>
        <div className={styles.headText}>
          {showGoal && goal?.title && (
            <Link className={styles.goalLink} to={`/goals/${goal._id}`}>
              {goal.title}
            </Link>
          )}
          <span className={styles.meta}>
            {complete ? (
              <span className={styles.doneLabel}>Done for today ✓</span>
            ) : (
              <>
                <span className="num">
                  {done}/{open.length}
                </span>{" "}
                today
              </>
            )}
            {showGoal && typeof goalProgress === "number" && (
              <>
                {" · goal "}
                <span className="num">{goalProgress}%</span>
                {delta && (
                  <span key={delta.key} className={`num ${styles.delta}`} onAnimationEnd={clearDelta} aria-hidden="true">
                    +{delta.amount}%
                  </span>
                )}
              </>
            )}
          </span>
          {phase && <span className={styles.phase}>{phase}</span>}
        </div>

        <button
          className={styles.regen}
          onClick={regenerate}
          disabled={regenerating}
          title="New tasks for today"
          aria-label={`New tasks for ${goal?.title || "this goal"} today`}
        >
          <RefreshCw size={15} aria-hidden="true" className={regenerating ? styles.spin : undefined} />
        </button>
      </div>

      <ul className={styles.tasks}>
        {mission.tasks.map((task) => {
          const status = statusOf(task);
          const parked = status === "skipped" || status === "moved";
          return (
            <li key={task._id} className={styles.task}>
              <button
                className={status === "done" ? ui.checked : ui.check}
                onClick={() => setStatus(task, status === "done" ? "todo" : "done")}
                aria-pressed={status === "done"}
                aria-label={status === "done" ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
              >
                {status === "done" && <Check size={14} strokeWidth={3} aria-hidden="true" />}
              </button>

              <span className={styles.taskTitle}>
                <span className={status !== "todo" ? ui.done : undefined}>{task.title}</span>
                {parked && <span className={styles.skipped}> · {status === "moved" ? "tomorrow" : "skipped"}</span>}
                {task.reason && status === "todo" && <span className={styles.why}>{task.reason}</span>}
              </span>

              <span className={`num ${styles.minutes}`}>{task.minutes}m</span>

              <span className={styles.rowActions}>
                {status !== "done" && (
                  <button
                    className={styles.skip}
                    onClick={() => (parked ? setStatus(task, "todo") : park(task, "skipped", "Skipped for today"))}
                    title={parked ? "Bring back" : "Skip for today"}
                    aria-label={parked ? `Bring back: ${task.title}` : `Skip for today: ${task.title}`}
                  >
                    {parked ? <Undo2 size={15} aria-hidden="true" /> : <SkipForward size={15} aria-hidden="true" />}
                  </button>
                )}
                <RowMenu
                  label={`More for: ${task.title}`}
                  items={[
                    ...(status === "todo"
                      ? [{ label: "Move to tomorrow", onSelect: () => park(task, "moved", "Moved to tomorrow") }]
                      : []),
                    { label: "Remove task", danger: true, onSelect: () => removeTask(task) },
                  ]}
                />
              </span>
            </li>
          );
        })}
      </ul>

      <form className={styles.addRow} onSubmit={handleAdd}>
        <input
          className={styles.addInput}
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          placeholder="Add your own task"
          aria-label={`Add your own task to ${goal?.title || "this goal"}`}
        />
        <button className={styles.addBtn} type="submit" disabled={!newTask.trim()} aria-label="Add task" title="Add task">
          <Plus size={16} aria-hidden="true" />
        </button>
      </form>
    </section>
  );
};

export default MissionCard;
