import { Fragment, useEffect, useRef, useState } from "react";
import { Send, SquarePen } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import ui from "../../components/ui/ui.module.css";
import styles from "./AICoach.module.css";
import { getMessages, sendMessage, newChat, answerProposal } from "../../services/coachService";
import { formatDay, todayKey, addDays, toDayKey } from "../../utils/date";
import { showToast } from "../../utils/toast";

const SUGGESTIONS = ["What should I do today?", "I only have 45 minutes", "How am I doing?", "I'm falling behind"];

// "Today", "Yesterday" or "Mon, 14 Dec" above the first message of each day.
const dayLabel = (key) => {
  if (key === todayKey()) return "Today";
  if (key === addDays(todayKey(), -1)) return "Yesterday";
  return formatDay(key, { weekday: "short", day: "numeric", month: "short" });
};
const dayOf = (m) => (m.createdAt ? toDayKey(new Date(m.createdAt)) : todayKey());

// A change the coach suggests for today: nothing happens until "Apply".
// Only the newest one can be applied (older ones are "replaced").
const Proposal = ({ message, onAnswered }) => {
  const [busy, setBusy] = useState(false);
  const { proposal } = message;
  const stale = proposal.day !== todayKey();

  const answer = async (action) => {
    try {
      setBusy(true);
      const { message: saved } = await answerProposal(message._id, action);
      onAnswered(saved);
      if (action === "apply") showToast("Today's plan is updated");
    } catch (err) {
      showToast(`Couldn't do that. ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.proposal}>
      <p className={styles.proposalText}>{proposal.summary || "Change today's plan"}</p>
      {proposal.state === "proposed" && !stale ? (
        <div className={styles.proposalActions}>
          <button className={ui.btn} disabled={busy} onClick={() => answer("apply")}>
            Apply
          </button>
          <button className={ui.btnGhost} disabled={busy} onClick={() => answer("ignore")}>
            Ignore
          </button>
        </div>
      ) : (
        <span className={styles.proposalState}>
          {{ applied: "Applied ✓", ignored: "Ignored", replaced: "Replaced by a newer suggestion" }[proposal.state] ||
            "Was for another day"}
        </span>
      )}
    </div>
  );
};

// Chat with the coach (Gemini). The last 7 days are kept; "New chat" starts
// a fresh conversation.
const AICoach = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const tempCounter = useRef(0);

  useEffect(() => {
    getMessages()
      .then(setMessages)
      .catch((err) => setError(err.message));
  }, []);

  // Keep the newest message in view.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const send = async (text) => {
    const content = text.trim();
    if (!content || sending) return;

    // Show the user's message right away, then swap in the saved one.
    tempCounter.current += 1;
    const tempId = `temp-${tempCounter.current}`;
    setMessages((prev) => [...prev, { _id: tempId, role: "user", content, createdAt: new Date().toISOString() }]);
    setInput("");
    setSending(true);
    setError("");

    try {
      const { userMessage, reply } = await sendMessage(content);
      const replaced = (m) =>
        reply.proposal && m.proposal?.state === "proposed" ? { ...m, proposal: { ...m.proposal, state: "replaced" } } : m;
      setMessages((prev) => [...prev.filter((m) => m._id !== tempId).map(replaced), userMessage, reply]);
    } catch (err) {
      setError(err.message);
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setInput(content);
    } finally {
      setSending(false);
    }
  };

  const startNewChat = async () => {
    const before = messages;
    setMessages([]);
    try {
      await newChat();
    } catch (err) {
      setMessages(before);
      setError(err.message);
    }
  };

  const replaceMessage = (saved) => setMessages((prev) => prev.map((m) => (m._id === saved._id ? saved : m)));

  return (
    <AppShell>
      <PageHeader title="Coach">
        {messages.length > 0 && (
          <button className={ui.btnGhost} onClick={startNewChat}>
            <SquarePen size={14} aria-hidden="true" /> New chat
          </button>
        )}
      </PageHeader>

      <div className={styles.chat}>
        <div className={styles.messages} aria-live="polite">
          {messages.length === 0 && !sending && (
            <p className={styles.welcome}>Ask about today's plan, your goals, or how much time you have.</p>
          )}

          {messages.map((m, i) => {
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
                  {m.proposal && <Proposal message={m} onAnswered={replaceMessage} />}
                </div>
              </Fragment>
            );
          })}

          {sending && <div className={`${styles.botMsg} ${styles.typing}`}>Thinking…</div>}
          <div ref={bottomRef} />
        </div>

        <div className={styles.suggestions}>
          {SUGGESTIONS.map((s) => (
            <button key={s} className={styles.chip} onClick={() => send(s)} disabled={sending}>
              {s}
            </button>
          ))}
        </div>

        {error && <p className={ui.error}>{error}</p>}

        <form
          className={styles.inputRow}
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            className={ui.input}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask your coach"
            aria-label="Message to your coach"
            maxLength={1000}
          />
          <button className={ui.btn} type="submit" disabled={sending || !input.trim()} aria-label="Send">
            <Send size={15} />
          </button>
        </form>
      </div>
    </AppShell>
  );
};

export default AICoach;
