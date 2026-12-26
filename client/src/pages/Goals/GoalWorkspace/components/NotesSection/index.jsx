import { useState } from "react";
import { Trash2 } from "lucide-react";
import styles from "./NotesSection.module.css";
import ui from "../../../../../components/ui/ui.module.css";
import { addNote, deleteNote } from "../../../../../services/goalService";

// Free-form notes attached to a goal (ideas, resources, reflections).
const NotesSection = ({ goal, onGoalChange }) => {
  const [content, setContent] = useState("");
  const [error, setError] = useState("");

  const run = async (action) => {
    try {
      setError("");
      onGoalChange(await action());
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    run(async () => {
      const updated = await addNote(goal._id, content);
      setContent("");
      return updated;
    });
  };

  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Notes</h2>

      <form className={styles.form} onSubmit={handleAdd}>
        <textarea
          className={ui.input}
          rows="3"
          placeholder="Resources, ideas, things you learned"
          aria-label="New note"
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <button className={ui.btnGhost} type="submit">
          Add note
        </button>
      </form>

      {error && <p className={ui.error}>{error}</p>}

      {goal.notes.length === 0 ? (
        <p className={ui.muted}>No notes yet.</p>
      ) : (
        <div className={styles.notes}>
          {goal.notes.map((note) => (
            <article key={note._id} className={styles.note}>
              <p>{note.content}</p>
              <div className={ui.spread}>
                <span className={ui.muted}>
                  {new Date(note.createdAt).toLocaleString("en-GB", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <button
                  className={ui.iconBtn}
                  onClick={() => run(() => deleteNote(goal._id, note._id))}
                  aria-label="Delete note"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

export default NotesSection;
