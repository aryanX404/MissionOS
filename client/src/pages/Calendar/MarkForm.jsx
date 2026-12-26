// Say what's happening on the chosen days (a chip, or your own words) and how
// much time there is. Used by the calendar (many days) and a day's page (one day).

import { useState } from "react";
import Chips from "../../components/ui/Chips";
import ui from "../../components/ui/ui.module.css";
import styles from "./MarkForm.module.css";
import { clearDays, markDays } from "../../services/availabilityService";
import { showToast } from "../../utils/toast";
import { forget } from "../../utils/cache";
import { todayKey } from "../../utils/date";
import { AMOUNTS, KINDS, labelOf } from "../../utils/days";

const CUSTOM = labelOf(KINDS, "other");
const ONCE = "Just this day";
const WEEKLY = "Every week on this day";

// days: ["2026-12-28"]; marks: { day -> mark }; from: first day of the view.
// onDone gets the calendar's new marks plus `changes` (goals that got later).
const MarkForm = ({ days, marks, from, onDone, onCancel }) => {
  // When the days share one mark, the chips start with it.
  const chosen = days.map((d) => marks[d]);
  const first = chosen[0];
  const same = first && chosen.every((m) => m && m.kind === first.kind && m.label === first.label && m.amount === first.amount);

  const [kind, setKind] = useState(same ? [labelOf(KINDS, first.kind)] : []);
  const [label, setLabel] = useState((same && first.label) || "");
  const [amount, setAmount] = useState(same ? [labelOf(AMOUNTS, first.amount)] : []);
  const [repeat, setRepeat] = useState([same && chosen.every((m) => m.repeat) ? WEEKLY : ONCE]);
  const custom = kind[0] === CUSTOM;
  const [busy, setBusy] = useState(false);

  const run = async (request, message) => {
    setBusy(true);
    try {
      const result = await request;
      forget("goals");
      showToast(message);
      onDone(result);
    } catch (err) {
      showToast(err.message);
      setBusy(false);
    }
  };

  const save = () => {
    const restToday = days.includes(todayKey()) && AMOUNTS[amount[0]] === "none";
    run(
      markDays(days, { kind: KINDS[kind[0]], label: custom ? label.trim() : "", amount: AMOUNTS[amount[0]], repeat: repeat[0] === WEEKLY }, from),
      restToday ? "Saved. No tasks today, enjoy." : "Saved. Your plan works around it.",
    );
  };

  return (
    <div className={styles.form}>
      <p className={styles.q}>What&apos;s happening?</p>
      <Chips options={Object.keys(KINDS)} value={kind} onChange={setKind} label="What's happening" />
      {custom && (
        <input
          className={ui.input}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Type it, e.g. Cousin's wedding"
          aria-label="Your own reason"
          maxLength={30}
          autoFocus={!label}
        />
      )}

      <p className={styles.q}>Time available</p>
      <Chips options={Object.keys(AMOUNTS)} value={amount} onChange={setAmount} label="Time available" />

      <p className={styles.q}>Repeat</p>
      <Chips options={[ONCE, WEEKLY]} value={repeat} onChange={(v) => setRepeat(v.length ? v : [ONCE])} label="Repeat" />

      <div className={styles.actions}>
        <button className={ui.btn} type="button" onClick={save} disabled={busy || !kind.length || (custom && !label.trim()) || !amount.length}>
          {busy ? "Saving…" : "Save"}
        </button>
        {chosen.some(Boolean) && (
          <button className={ui.btnGhost} type="button" onClick={() => run(clearDays(days, from), "Cleared.")} disabled={busy}>
            {chosen.every((m) => m?.repeat) ? "Clear every week" : "Clear"}
          </button>
        )}
        <button className={ui.btnGhost} type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  );
};

export default MarkForm;
