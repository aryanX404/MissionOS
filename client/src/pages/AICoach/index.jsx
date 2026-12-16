import { useEffect, useRef, useState } from "react";
import { Send, Trash2 } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import ConfirmModal from "../../components/ui/ConfirmModal";
import ui from "../../components/ui/ui.module.css";
import styles from "./AICoach.module.css";
import { getMessages, sendMessage, clearMessages } from "../../services/coachService";

const SUGGESTIONS = ["What should I do today?", "How am I doing?", "I'm falling behind"];

const AICoach = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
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

    // Show the user's message right away ("optimistic" update),
    // then replace it with the saved one when the server answers.
    tempCounter.current += 1;
    const tempId = `temp-${tempCounter.current}`;
    setMessages((prev) => [...prev, { _id: tempId, role: "user", content }]);
    setInput("");
    setSending(true);
    setError("");

    try {
      const { userMessage, reply } = await sendMessage(content);
      setMessages((prev) => [...prev.filter((m) => m._id !== tempId), userMessage, reply]);
    } catch (err) {
      setError(err.message);
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setInput(content);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await clearMessages();
      setMessages([]);
    } catch (err) {
      setError(err.message);
    }
    setConfirmClear(false);
  };

  return (
    <AppShell>
      <PageHeader title="Coach">
        {messages.length > 0 && (
          <button className={ui.btnGhost} onClick={() => setConfirmClear(true)}>
            <Trash2 size={14} aria-hidden="true" /> Clear
          </button>
        )}
      </PageHeader>

      <div className={styles.chat}>
        <div className={styles.messages}>
          {messages.length === 0 && !sending && (
            <p className={styles.welcome}>Ask about your goals or today's plan.</p>
          )}

          {messages.map((m) => (
            <div key={m._id} className={m.role === "user" ? styles.userMsg : styles.botMsg}>
              <p>{m.content}</p>
            </div>
          ))}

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
          />
          <button className={ui.btn} type="submit" disabled={sending || !input.trim()} aria-label="Send">
            <Send size={15} />
          </button>
        </form>
      </div>

      <ConfirmModal
        isOpen={confirmClear}
        title="Clear conversation?"
        message="All messages with your coach will be deleted."
        confirmText="Clear"
        onConfirm={handleClear}
        onCancel={() => setConfirmClear(false)}
      />
    </AppShell>
  );
};

export default AICoach;
