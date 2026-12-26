import { Fragment, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import PlanDiff from "../PlanDiff";
import ui from "../../ui/ui.module.css";
import styles from "./GoalChat.module.css";
import { applyGoalChat, getGoalChat, ignoreGoalChat, sendGoalChat } from "../../../services/goalService";
import { addDays, formatDay, toDayKey, todayKey } from "../../../utils/date";

const STARTERS = {
  locked: ["Is my plan realistic?", "I'm short on time this month", "This feels too hard", "I already know some of this"],
  draft: ["Is this plan realistic?", "Make it fit my deadline", "Add more practice", "Fewer milestones"],
};

const dayLabel = (key) => {
  if (key === todayKey()) return "Today";
  if (key === addDays(todayKey(), -1)) return "Yesterday";
  return formatDay(key, { weekday: "short", day: "numeric", month: "short" });
};
const dayOf = (m) => (m.createdAt ? toDayKey(new Date(m.createdAt)) : todayKey());

// A suggested change: the diff, then [Apply] [Ignore]. Nothing changes until Apply.
const Proposal = ({ message, busy, onApply, onIgnore }) => {
  const { proposal } = message;
  return (
    <div className={styles.proposal}>
      <p className={styles.proposalTitle}>{proposal.summary}</p>
      <PlanDiff diff={proposal.changes} />
      {proposal.state === "proposed" ? (
        <>
          <p className={styles.proposalNote}>Nothing changes until you tap Apply.</p>
          <div className={styles.proposalActions}>
          <button className={ui.btn} onClick={() => onApply(message)} disabled={busy}>
            {busy ? "Applying…" : "Apply"}
          </button>
            <button className={ui.btnGhost} onClick={() => onIgnore(message)} disabled={busy}>
              Ignore
            </button>
          </div>
        </>
      ) : (
        <p className={styles.proposalState}>
          {proposal.state === "applied"
            ? `Applied${proposal.appliedVersion ? ` · version ${proposal.appliedVersion}` : ""}`
            : "Not applied"}
        </p>
      )}
    </div>
  );
};

// The review chat for one goal: a side panel on desktop, a full-screen sheet
// on phones. Mounted only while open. `stage` is "locked" or "draft".
// onApplied(result, message) runs after a suggestion is applied.
const GoalChat = ({ goal, stage, onClose, onApplied }) => {
  const [messages, setMessages] = useState(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [applying, setApplying] = useState("");
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const tempCount = useRef(0);

  useEffect(() => {
    getGoalChat(goal._id)
      .then(setMessages)
      .catch((err) => {
        setMessages([]);
        setError(err.message);
      });
  }, [goal._id]);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, sending]);

  const replace = (saved) => setMessages((prev) => prev.map((m) => (m._id === saved._id ? saved : m)));

  const send = async (text) => {
    const content = text.trim();
    if (!content || sending) return;
    tempCount.current += 1;
    const temp = { _id: `temp-${tempCount.current}`, role: "user", content, createdAt: new Date().toISOString() };
    setMessages((prev) => [...prev, temp]);
    setInput("");
    setSending(true);
    setError("");
    try {
      const [userMsg, reply] = await sendGoalChat(goal._id, content, todayKey());
      // Only the newest suggestion stays open (the server does the same).
      const settle = (m) => (m.proposal?.state === "proposed" ? { ...m, proposal: { ...m.proposal, state: "ignored" } } : m);
      setMessages((prev) => [...prev.filter((m) => m._id !== temp._id).map(settle), userMsg, reply]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== temp._id));
      setInput(content);
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const apply = async (message) => {
    setApplying(message._id);
    setError("");
    try {
      const result = await applyGoalChat(goal._id, message._id, todayKey());
      replace(result.message);
      onApplied(result, message);
    } catch (err) {
      setError(err.message);
      // A stale suggestion is set aside on the server: show that.
      if (/changed since/.test(err.message)) replace({ ...message, proposal: { ...message.proposal, state: "ignored" } });
    } finally {
      setApplying("");
    }
  };

  const ignore = async (message) => {
    replace({ ...message, proposal: { ...message.proposal, state: "ignored" } });
    try {
      await ignoreGoalChat(goal._id, message._id);
    } catch {
      // Already settled on the server; nothing to undo.
    }
  };

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <aside className={styles.panel} role="dialog" aria-modal="false" aria-labelledby="goal-chat-title">
        <header className={styles.head}>
          <div>
            <h2 id="goal-chat-title" className={styles.title}>
              <MessageCircle size={17} aria-hidden="true" /> Talk it through
            </h2>
            <p className={styles.subtitle}>{goal.title}</p>
          </div>
          <button className={styles.close} onClick={onClose} aria-label="Close the chat">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.messages} aria-live="polite">
          {messages === null && <p className={styles.welcome}>Loading…</p>}
          {messages?.length === 0 && !sending && (
            <p className={styles.welcome}>
              Ask anything about this plan. Suggested changes show up here, and nothing changes until you tap Apply.
            </p>
          )}
          {messages?.map((m, i) => {
            const day = dayOf(m);
            const newDay = i === 0 || dayOf(messages[i - 1]) !== day;
            return (
              <Fragment key={m._id}>
                {newDay && (
                  <div className={styles.daySep}>
                    <span>{dayLabel(day)}</span>
                  </div>
                )}
                <div className={m.role === "user" ? styles.userMsg : styles.botMsg}>
                  <p>{m.content}</p>
                  {m.proposal && <Proposal message={m} busy={applying === m._id} onApply={apply} onIgnore={ignore} />}
                </div>
              </Fragment>
            );
          })}
          {sending && <div className={`${styles.botMsg} ${styles.typing}`}>Thinking…</div>}
          <div ref={bottomRef} />
        </div>

        {messages?.length === 0 && (
          <div className={styles.starters}>
            {STARTERS[stage].map((s) => (
              <button key={s} className={styles.chip} onClick={() => send(s)} disabled={sending}>
                {s}
              </button>
            ))}
          </div>
        )}

        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}

        <form
          className={styles.inputRow}
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <textarea
            ref={inputRef}
            className={`${ui.input} ${styles.input}`}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder="Ask about your plan"
            aria-label="Message about this plan"
            maxLength={1000}
          />
          <button className={ui.btn} type="submit" disabled={sending || !input.trim()} aria-label="Send">
            <Send size={15} aria-hidden="true" />
          </button>
        </form>
      </aside>
    </>
  );
};

export default GoalChat;
