import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Plus, SkipForward, Undo2 } from "lucide-react";
import ui from "../../ui/ui.module.css";
import styles from "./MissionCard.module.css";
import RowMenu from "../../ui/RowMenu";
import { showToast } from "../../../utils/toast";
import { makeSyncQueue } from "../../../utils/syncQueue";
import { countTasks, openFirst, statusOf } from "../../../utils/tasks";
import { skipPep } from "../../../utils/pep";
import { sendOrQueue } from "../../../utils/outbox";
import {
  addTask,
  deleteTask,
  editTask,
  swapTask,
  restoreTasks,
} from "../../../services/missionService";

const withStatus = (task, status) => ({ ...task, status, completed: status === "done" });

const isTemp = (id) => String(id).startsWith("temp-");

const hasDetail = (task) => task.steps?.length > 0 || task.doneWhen || task.resource || task.reason;

// Why this task, its steps, "Done when" and where to look, shown when a task is opened. The
// resource is a search query or a doc name (never a made-up link), so it
// opens as a web search.
const TaskDetail = ({ task, id }) => (
  <div className={styles.detail} id={id}>
    {task.reason && <p className={styles.why}>{task.reason}</p>}
    {task.steps?.length > 0 && (
      <ol className={styles.steps}>
        {task.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    )}
    {task.doneWhen && (
      <p className={styles.detailLine}>
        <span className={styles.detailLabel}>Done when</span> {task.doneWhen}
      </p>
    )}
    {task.resource && (
      <p className={styles.detailLine}>
        <span className={styles.detailLabel}>Look up</span>{" "}
        <a href={`https://www.google.com/search?q=${encodeURIComponent(task.resource)}`} target="_blank" rel="noreferrer">
          {task.resource}
        </a>
      </p>
    )}
  </div>
);

// One goal's tasks for today: checkbox, title, minutes, skip, a ⋯ menu
// (edit, swap, skip, remove) and an input to add your own. Open tasks are on
// top, hardest first; ticked ones go to the bottom. Whatever is left at the end
// of the day comes back tomorrow by itself.
// There's no "new tasks for today": a day's tasks are never all replaced at
// once. One task can be swapped for another of the same size.
//
// Every change shows at once and is saved in the background; if saving
// fails it's undone with a toast. Remove, skip, edit and swap can be undone
// from the toast for 5 seconds.
// `onChange(updater)` applies `updater(mission) => mission` to the parent's state.
// The goal's own progress is on its page; here only today counts.
// `stage`: one short line under the goal's name (optional).
const MissionCard = ({ mission, onChange, showGoal = true, stage }) => {
  const [newTask, setNewTask] = useState("");
  const [swapping, setSwapping] = useState(null);
  const [editing, setEditing] = useState(null); // { id, title, minutes }
  const [openTask, setOpenTask] = useState(null);
  const [adding, setAdding] = useState(false);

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
      // Offline: kept and sent when back online (utils/outbox.js).
      (value) => sendOrQueue("task", `task:${task._id}`, { missionId: mission._id, taskId: task._id, status: value }),
      (confirmed, err) => {
        updateTask(task._id, (t) => withStatus(t, confirmed));
        showToast(`Couldn't save that change. ${err.message}`);
      },
    );
  };

  const skip = (task) => {
    const before = statusOf(task);
    const skipped = mission.tasks.filter((t) => statusOf(t) === "skipped").length + 1;
    setStatus(task, "skipped");
    showToast(skipped >= 2 ? skipPep() : "Skipped. It'll be back tomorrow.", {
      action: { label: "Undo", onClick: () => setStatus(task, before) },
    });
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
        queue.set(
          task._id,
          "todo",
          statusOf(local),
          (value) => sendOrQueue("task", `task:${task._id}`, { missionId: mission._id, taskId: task._id, status: value }),
          () => {},
        );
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

  // Edit title / minutes in place; Undo puts the old ones back.
  const saveEdit = async () => {
    const task = missionRef.current.tasks.find((t) => t._id === editing.id);
    const title = editing.title.trim();
    const minutes = Math.min(240, Math.max(5, Math.round(Number(editing.minutes) || task.minutes)));
    setEditing(null);
    if (!task || (title === task.title && minutes === task.minutes) || !title) return;
    const old = { title: task.title, minutes: task.minutes };
    updateTask(task._id, (t) => ({ ...t, title, minutes, editedByUser: true }));
    try {
      await editTask(mission._id, task._id, { title, minutes });
      showToast("Task changed", {
        action: {
          label: "Undo",
          onClick: () => {
            updateTask(task._id, (t) => ({ ...t, ...old }));
            editTask(mission._id, task._id, old).catch((err) => showToast(`Couldn't undo. ${err.message}`));
          },
        },
      });
    } catch (err) {
      updateTask(task._id, (t) => ({ ...t, ...old }));
      showToast(`Couldn't save that. ${err.message}`);
    }
  };

  // One task for another of the same size (AI); Undo brings the old one back.
  const swap = async (task) => {
    setSwapping(task._id);
    try {
      const { task: next, previous } = await swapTask(mission._id, task._id);
      updateTask(task._id, () => next);
      setOpenTask(null);
      showToast(`Swapped for "${next.title}"`, {
        action: {
          label: "Undo",
          onClick: () => {
            const tasks = missionRef.current.tasks.map((t) => (t._id === next._id ? { ...t, ...previous } : t));
            onChange((m) => ({ ...m, tasks }));
            restoreTasks(mission._id, tasks.filter((t) => !isTemp(t._id))).catch((err) =>
              showToast(`Couldn't undo. ${err.message}`),
            );
          },
        },
      });
    } catch (err) {
      showToast(err.message);
    } finally {
      setSwapping(null);
    }
  };

  const { done, total } = countTasks(mission.tasks);
  const complete = total > 0 && done === total;
  const goal = mission.goal;

  return (
    <section
      className={complete ? `${styles.mission} ${styles.complete}` : styles.mission}
      aria-label={goal?.title || "Today's tasks"}
    >
      {showGoal && (
        <div className={styles.head}>
          <div className={styles.headText}>
            {goal?.title && (
              <Link className={styles.goalLink} to={`/goals/${goal._id}`}>
                {goal.title}
              </Link>
            )}
            {stage && <span className={styles.stage}>{stage}</span>}
          </div>
          {total > 0 && (
            <span className={`num ${styles.count} ${complete ? styles.doneLabel : ""}`} aria-label={`${done} of ${total} done`}>
              {complete && <Check size={15} strokeWidth={3} aria-hidden="true" />}
              {done}/{total}
            </span>
          )}
        </div>
      )}

      {mission.tasks.every((t) => statusOf(t) === "moved") && (
        <p className={styles.notToday}>No tasks today: your time went to other goals. Add one below if you like.</p>
      )}

      <ul className={styles.tasks}>
        {openFirst(mission.tasks).map((task) => {
          const status = statusOf(task);
          const parked = status === "skipped" || status === "moved";
          return (
            <li
              key={task._id}
              className={editing?.id === task._id ? `${styles.task} ${styles.taskEditing}` : styles.task}
            >
              <button
                className={status === "done" ? ui.checked : ui.check}
                onClick={() => setStatus(task, status === "done" ? "todo" : "done")}
                aria-pressed={status === "done"}
                aria-label={status === "done" ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
              >
                {status === "done" && <Check size={14} strokeWidth={3} aria-hidden="true" />}
              </button>

              {editing?.id === task._id ? (
                <form
                  className={styles.editRow}
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveEdit();
                  }}
                  onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                >
                  <input
                    className={styles.editTitle}
                    value={editing.title}
                    onChange={(e) => setEditing((x) => ({ ...x, title: e.target.value.slice(0, 200) }))}
                    aria-label="Task title"
                    autoFocus
                  />
                  <input
                    className={styles.editMinutes}
                    type="number"
                    min={5}
                    max={240}
                    step={5}
                    value={editing.minutes}
                    onChange={(e) => setEditing((x) => ({ ...x, minutes: e.target.value }))}
                    aria-label="Minutes"
                  />
                  <button className={styles.editSave} type="submit">
                    Save
                  </button>
                  <button className={styles.editCancel} type="button" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </form>
              ) : swapping === task._id ? (
                <span className={`${styles.taskTitle} ${styles.swapping}`}>Finding another task…</span>
              ) : hasDetail(task) ? (
                <button
                  className={`${styles.taskTitle} ${styles.titleBtn}`}
                  onClick={() => setOpenTask(openTask === task._id ? null : task._id)}
                  aria-expanded={openTask === task._id}
                  aria-controls={`detail-${task._id}`}
                >
                  <span className={status !== "todo" ? ui.done : undefined}>{task.title}</span>
                  {parked && <span className={styles.skipped}> · {status === "moved" ? "tomorrow" : "skipped"}</span>}
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={openTask === task._id ? `${styles.chev} ${styles.chevOpen}` : styles.chev}
                  />
                </button>
              ) : (
                <span className={styles.taskTitle}>
                  <span className={status !== "todo" ? ui.done : undefined}>{task.title}</span>
                  {parked && <span className={styles.skipped}> · {status === "moved" ? "tomorrow" : "skipped"}</span>}
                </span>
              )}

              <span className={`num ${styles.minutes}`}>{task.minutes}m</span>

              <span className={styles.rowActions}>
                {status !== "done" && (
                  <button
                    className={parked ? `${styles.skip} ${styles.bringBack}` : styles.skip}
                    onClick={() => (parked ? setStatus(task, "todo") : skip(task))}
                    title={parked ? "Bring back" : "Skip for today"}
                    aria-label={parked ? `Bring back: ${task.title}` : `Skip for today: ${task.title}`}
                  >
                    {parked ? <Undo2 size={15} aria-hidden="true" /> : <SkipForward size={15} aria-hidden="true" />}
                  </button>
                )}
                <RowMenu
                  label={`More for: ${task.title}`}
                  items={[
                    { label: "Edit", onSelect: () => setEditing({ id: task._id, title: task.title, minutes: task.minutes }) },
                    ...(status === "todo" && !task.addedByUser && !isTemp(task._id)
                      ? [{ label: "Swap for another", onSelect: () => swap(task) }]
                      : []),
                    ...(status === "todo"
                      ? [{ label: "Skip for today", onSelect: () => skip(task) }]
                      : []),
                    { label: "Remove task", danger: true, onSelect: () => removeTask(task) },
                  ]}
                />
              </span>
              {openTask === task._id && <TaskDetail task={task} id={`detail-${task._id}`} />}
            </li>
          );
        })}
      </ul>

      {!adding ? (
        <button className={styles.addOpen} onClick={() => setAdding(true)} aria-label={`Add your own task to ${goal?.title || "this goal"}`}>
          <Plus size={16} aria-hidden="true" /> Add task
        </button>
      ) : (
        <form className={styles.addRow} onSubmit={handleAdd} onKeyDown={(e) => e.key === "Escape" && setAdding(false)}>
          <input
            className={styles.addInput}
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            onBlur={() => !newTask.trim() && setAdding(false)}
            placeholder="Your own task"
            autoFocus
            aria-label={`Add your own task to ${goal?.title || "this goal"}`}
          />
          <button className={styles.addBtn} type="submit" disabled={!newTask.trim()} aria-label="Add task" title="Add task">
            <Plus size={16} aria-hidden="true" />
          </button>
        </form>
      )}
    </section>
  );
};

export default MissionCard;
