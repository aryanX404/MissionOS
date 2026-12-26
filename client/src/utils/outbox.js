// Ticks made offline wait here (localStorage) and are sent when the device
// is back online, oldest first. One entry per task / habit-day: the newest
// value wins. Used for task status, habit ticks and class attendance.
import { setTaskStatus } from "../services/missionService";
import { setHabitDone } from "../services/habitService";
import { setClassMark } from "../services/collegeService";

const KEY = "missionos-outbox";
const SENDERS = {
  task: ({ missionId, taskId, status }) => setTaskStatus(missionId, taskId, status),
  habit: ({ habitId, day, done }) => setHabitDone(habitId, day, done),
  mark: ({ slot, day, status }) => setClassMark(slot, day, status),
};

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};
const write = (list) => {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    // ignore: storage blocked
  }
};

const remove = (key) => write(read().filter((e) => e.key !== key));

export const pendingCount = () => read().length;

// Send now; if the device is offline, keep it for later instead of failing.
// Resolves either way when offline, so the tick stays on screen.
export const sendOrQueue = async (kind, key, payload) => {
  try {
    const result = await SENDERS[kind](payload);
    remove(key); // a newer value went through: drop an older queued one
    return result;
  } catch (err) {
    if (!err.offline) throw err;
    write([...read().filter((e) => e.key !== key), { kind, key, payload }]);
    return { queued: true };
  }
};

let flushing = null;

// Send everything queued. Stops at the first offline error; an entry the
// server rejects (e.g. the task was deleted) is dropped.
export const flushOutbox = () => {
  if (flushing) return flushing;
  flushing = (async () => {
    for (const entry of read()) {
      try {
        await SENDERS[entry.kind](entry.payload);
        remove(entry.key);
      } catch (err) {
        if (err.offline) break;
        remove(entry.key);
      }
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
};
