import { useState } from "react";
import ui from "../ui.module.css";
import styles from "./TimeField.module.css";
import { clock } from "../../../utils/format";

const HALVES = ["AM", "PM"];

const halfOf = (time) => (Number(time.slice(0, 2)) < 12 ? "AM" : "PM");
const withHalf = (time, half) => {
  const hour = (Number(time.slice(0, 2)) % 12) + (half === "PM" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}${time.slice(2)}`;
};

// While typing: "930" reads "9:30", "1030" reads "10:30"
const spell = (text) => {
  const digits = text.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, -2)}:${digits.slice(-2)}` : digits;
};

// Typed text as "HH:MM", or null when it's no time. Without AM or PM it's the
// likely one: after `after`, or else between 7 in the morning and 7 at night.
const read = (text, half, after) => {
  const [hour, minute = "00"] = text.split(":");
  if (!hour || Number(hour) > 23 || Number(minute) > 59) return null;
  const time = `${hour.padStart(2, "0")}:${minute}`;
  if (Number(hour) > 12 || Number(hour) === 0) return time; // typed in 24 hours
  if (half) return withHalf(time, half);
  const morning = withHalf(time, "AM");
  if (after) return morning > after ? morning : withHalf(time, "PM");
  return morning >= "07:00" ? morning : withHalf(time, "PM");
};

// A time you type, with a switch for AM and PM. "9", "930", "9:30 pm" and
// "2130" all work.
//   value, onChange   "HH:MM" (24 hours), or "" when there's no time
//   after             another time this one comes after
//   optional          emptying the field takes the time away
const TimeField = ({ id, label, value, onChange, after = "", optional = false }) => {
  const [draft, setDraft] = useState(null); // the text while it's being typed
  const [chosen, setChosen] = useState(""); // AM or PM, picked before there is a time

  const half = chosen || (value && halfOf(value));

  const type = (text) => {
    setDraft(spell(text));
    if (/[ap]/i.test(text)) setChosen(/p/i.test(text) ? "PM" : "AM");
  };

  const finish = () => {
    if (draft === null) return;
    setDraft(null);
    setChosen("");
    if (!draft && optional) return onChange("");
    // The same hour with other minutes stays in its half of the day
    const sameHour = value && draft.split(":")[0] === clock(value).split(":")[0];
    const time = read(draft, chosen || (sameHour && half), after);
    if (time) onChange(time); // not a time: the old one comes back
  };

  const choose = (next) => {
    if (value) onChange(withHalf(value, next));
    else setChosen(next);
  };

  return (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.field}>
        <input
          id={id}
          className={styles.text}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="9:30"
          value={draft ?? (value ? clock(value).split(" ")[0] : "")}
          onChange={(e) => type(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={finish}
          onKeyDown={(e) => e.key === "Enter" && finish()}
        />
        <div className={styles.halves} role="group" aria-label={`${label}, AM or PM`}>
          {HALVES.map((h) => (
            <button
              key={h}
              type="button"
              className={h === half ? styles.on : styles.half}
              aria-pressed={h === half}
              disabled={Boolean(after && value) && h !== half && withHalf(value, h) <= after}
              onClick={() => choose(h)}
            >
              {h}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TimeField;
