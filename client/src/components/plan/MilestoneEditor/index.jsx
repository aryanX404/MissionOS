import { useState } from "react";
import { ArrowDown, ArrowUp, Minus, Plus, Trash2, X } from "lucide-react";
import styles from "./MilestoneEditor.module.css";

let nextKey = 0;
const newKey = () => `new-${Date.now().toString(36)}-${(nextKey += 1)}`;

// Key of a milestone in the list (saved ones have milestoneId, drafts a key).
const milestoneKey = (m) => m.milestoneId || m.key;

// Edit a list of milestones inline: title, weeks, topics, description,
// reorder, delete, add. Finished milestones are shown but can't be changed.
// milestones: [{ milestoneId?, key?, title, description, items, estimatedWeeks, status? }]
const MilestoneEditor = ({ milestones, onChange }) => {
  const [draftItem, setDraftItem] = useState({});

  // Other topics need other weeks: the old week outline goes with the old topics.
  const update = (index, changes) =>
    onChange(
      milestones.map((m, i) =>
        i === index ? { ...m, ...changes, ...(changes.items ? { weeks: [] } : {}), userEdited: true } : m,
      ),
    );

  const move = (index, by) => {
    const next = [...milestones];
    const [m] = next.splice(index, 1);
    next.splice(index + by, 0, m);
    onChange(next);
  };

  const remove = (index) => onChange(milestones.filter((_, i) => i !== index));

  const add = () =>
    onChange([
      ...milestones,
      { key: newKey(), title: "", description: "", items: [], estimatedWeeks: 2, userEdited: true, isNew: true },
    ]);

  const addItem = (index) => {
    const k = milestoneKey(milestones[index]);
    const text = (draftItem[k] || "").trim();
    if (!text) return;
    update(index, { items: [...milestones[index].items, text.slice(0, 80)] });
    setDraftItem((d) => ({ ...d, [k]: "" }));
  };

  return (
    <div className={styles.editor}>
      <ol className={styles.list}>
        {milestones.map((m, i) => {
          const k = milestoneKey(m);
          const done = m.status === "completed";
          return (
            <li key={k} className={`${styles.card} ${done ? styles.done : ""}`}>
              <div className={styles.top}>
                <span className={styles.number}>{i + 1}</span>
                <textarea
                  className={styles.title}
                  rows={1}
                  value={m.title}
                  onChange={(e) => update(i, { title: e.target.value.replace(/\n/g, " ").slice(0, 80) })}
                  onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                  placeholder="Milestone name"
                  aria-label={`Milestone ${i + 1} name`}
                  disabled={done}
                  autoFocus={m.isNew}
                />
                {done && <span className={styles.badge}>Done</span>}
              </div>

              <textarea
                className={styles.description}
                value={m.description}
                onChange={(e) => update(i, { description: e.target.value.slice(0, 240) })}
                placeholder="What you can do at the end (one line)"
                aria-label={`Milestone ${i + 1} description`}
                rows={2}
                disabled={done}
              />

              <ul className={styles.items} aria-label="Topics">
                {m.items.map((item, j) => (
                  <li key={`${item}-${j}`} className={styles.item}>
                    {item}
                    {!done && (
                      <button
                        type="button"
                        className={styles.itemRemove}
                        onClick={() => update(i, { items: m.items.filter((_, x) => x !== j) })}
                        aria-label={`Remove topic ${item}`}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
                {!done && m.items.length < 8 && (
                  <li>
                    <input
                      className={styles.itemInput}
                      value={draftItem[k] || ""}
                      onChange={(e) => setDraftItem((d) => ({ ...d, [k]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addItem(i);
                        }
                      }}
                      onBlur={() => addItem(i)}
                      placeholder="+ topic"
                      aria-label={`Add a topic to milestone ${i + 1}`}
                    />
                  </li>
                )}
              </ul>

              <div className={styles.bottom}>
                <div className={styles.weeks} aria-label="Length in weeks">
                  <button
                    type="button"
                    onClick={() => update(i, { estimatedWeeks: Math.max(1, m.estimatedWeeks - 1) })}
                    disabled={done || m.estimatedWeeks <= 1}
                    aria-label="One week less"
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <span className="num">
                    {m.estimatedWeeks} wk
                  </span>
                  <button
                    type="button"
                    onClick={() => update(i, { estimatedWeeks: Math.min(12, m.estimatedWeeks + 1) })}
                    disabled={done || m.estimatedWeeks >= 12}
                    aria-label="One week more"
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>
                <div className={styles.tools}>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" title="Move up">
                    <ArrowUp size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === milestones.length - 1}
                    aria-label="Move down"
                    title="Move down"
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={done || milestones.length === 1}
                    aria-label={`Delete milestone ${m.title || i + 1}`}
                    title="Delete"
                    className={styles.delete}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {milestones.length < 12 && (
        <button type="button" className={styles.add} onClick={add}>
          <Plus size={16} aria-hidden="true" /> Add milestone
        </button>
      )}
    </div>
  );
};

export default MilestoneEditor;
