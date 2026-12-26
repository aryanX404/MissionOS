// App-wide toast (components/ui/Toast).
//   showToast("Couldn't save")
//   showToast("Task removed", { action: { label: "Undo", onClick: restore } })
// A toast with an action stays 5 s, a plain one 3.5 s. When a new toast
// replaces one with an action, that action's `onExpire` still runs, so the
// change it was waiting on is never lost.
export const TOAST_EVENT = "missionos:toast";

export const showToast = (message, options = {}) =>
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, ...options } }));

// "Removed. Undo" pattern: the change is made in the UI at once and `commit`
// runs only when the toast goes away without Undo. `undo` puts the UI back.
export const undoable = (message, { commit, undo }) =>
  showToast(message, {
    action: { label: "Undo", onClick: undo },
    onExpire: commit,
  });
