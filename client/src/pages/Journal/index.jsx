import { useEffect, useRef, useState } from "react";
import { Pencil, Trash2, Search } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import ConfirmModal from "../../components/ui/ConfirmModal";
import ui from "../../components/ui/ui.module.css";
import styles from "./Journal.module.css";
import { getEntries, createEntry, updateEntry, deleteEntry } from "../../services/journalService";
import { MOODS, moodEmoji } from "../../utils/format";
import { todayKey, formatDay } from "../../utils/date";

const emptyEntry = () => ({ title: "", content: "", mood: 3, tags: "", day: todayKey() });

const PROMPTS = [
  "What went well today?",
  "What drained your energy?",
  "What did you learn?",
  "What will you do differently tomorrow?",
];

const Journal = () => {
  const [entries, setEntries] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyEntry());
  const [editingId, setEditingId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

  // Reload the list when the search text changes, after a short pause
  // (a "debounce") so we don't send a request on every key press.
  useEffect(() => {
    const timer = setTimeout(() => {
      getEntries(search.trim())
        .then(setEntries)
        .catch((err) => setError(err.message));
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  const resetForm = () => {
    setForm(emptyEntry());
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.content.trim()) {
      setError("Write something first.");
      return;
    }

    const data = {
      ...form,
      // "ros, study" -> ["ros", "study"]
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
    };

    try {
      setSaving(true);
      setError("");
      if (editingId) {
        const updated = await updateEntry(editingId, data);
        setEntries((prev) => prev.map((x) => (x._id === updated._id ? updated : x)));
      } else {
        const created = await createEntry(data);
        setEntries((prev) => [created, ...prev]);
      }
      resetForm();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (entry) => {
    setEditingId(entry._id);
    setForm({
      title: entry.title,
      content: entry.content,
      mood: entry.mood,
      tags: entry.tags.join(", "),
      day: entry.day,
    });
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleDelete = async () => {
    try {
      await deleteEntry(toDelete._id);
      setEntries((prev) => prev.filter((x) => x._id !== toDelete._id));
      if (editingId === toDelete._id) resetForm();
    } catch (err) {
      setError(err.message);
    }
    setToDelete(null);
  };

  return (
    <AppShell>
      <PageHeader
        title="Journal"
        subtitle="Reflect on your day. Your mood feeds into Analytics and the AI Coach."
      />

      <div className={styles.layout}>
        {/* Editor */}
        <form ref={formRef} className={`${ui.card} ${ui.form}`} onSubmit={handleSubmit}>
          <h3 className={ui.cardTitle}>
            {editingId ? "Edit entry" : "New entry"}
            {editingId && (
              <button type="button" className={`${ui.btnGhost} ${ui.small}`} onClick={resetForm}>
                Cancel
              </button>
            )}
          </h3>

          <div className={ui.field}>
            <label className={ui.label}>How was your day?</label>
            <div className={styles.moods}>
              {MOODS.map((m) => (
                <button
                  type="button"
                  key={m.value}
                  className={form.mood === m.value ? styles.moodActive : styles.mood}
                  onClick={() => setForm({ ...form, mood: m.value })}
                >
                  <span>{m.emoji}</span>
                  <small>{m.label}</small>
                </button>
              ))}
            </div>
          </div>

          <div className={ui.row}>
            <div className={ui.field}>
              <label className={ui.label}>Title</label>
              <input
                className={ui.input}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="A productive Monday"
              />
            </div>
            <div className={ui.field} style={{ maxWidth: 170 }}>
              <label className={ui.label}>Date</label>
              <input
                className={ui.input}
                type="date"
                max={todayKey()}
                value={form.day}
                onChange={(e) => setForm({ ...form, day: e.target.value })}
              />
            </div>
          </div>

          <div className={ui.field}>
            <label className={ui.label}>Entry</label>
            <textarea
              className={ui.input}
              rows="9"
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder={PROMPTS.join("\n")}
            />
          </div>

          <div className={ui.field}>
            <label className={ui.label}>Tags (comma separated)</label>
            <input
              className={ui.input}
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="ros, gym, exams"
            />
          </div>

          {error && <p className={ui.error}>{error}</p>}

          <button className={ui.btn} type="submit" disabled={saving}>
            {saving ? "Saving..." : editingId ? "Save changes" : "Save entry"}
          </button>
        </form>

        {/* Past entries */}
        <div className={ui.stack}>
          <div className={styles.search}>
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries..."
            />
          </div>

          {entries.length === 0 ? (
            <div className={`${ui.card} ${ui.empty}`}>
              {search ? "No entries match your search." : "No entries yet. Your first one is a minute away."}
            </div>
          ) : (
            entries.map((entry) => (
              <article key={entry._id} className={`${ui.card} ${styles.entry}`}>
                <div className={ui.spread}>
                  <div className={ui.row}>
                    <span className={styles.entryMood}>{moodEmoji(entry.mood)}</span>
                    <div>
                      <h3>{entry.title || "Untitled"}</h3>
                      <span className={ui.muted}>
                        {formatDay(entry.day, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </div>
                  </div>
                  <div className={ui.row}>
                    <button className={ui.iconBtn} onClick={() => startEdit(entry)} aria-label="Edit">
                      <Pencil size={14} />
                    </button>
                    <button className={ui.iconBtn} onClick={() => setToDelete(entry)} aria-label="Delete">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <p className={styles.content}>{entry.content}</p>

                {entry.tags.length > 0 && (
                  <div className={ui.row}>
                    {entry.tags.map((tag) => (
                      <button key={tag} className={ui.pillMuted} onClick={() => setSearch(tag)}>
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(toDelete)}
        title="Delete entry?"
        message="Delete this journal entry? This can't be undone."
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </AppShell>
  );
};

export default Journal;
