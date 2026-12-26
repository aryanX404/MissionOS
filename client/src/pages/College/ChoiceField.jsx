import { useState } from "react";
import ui from "../../components/ui/ui.module.css";

const OTHER = "__other";

// A dropdown whose last option, "Other", opens a box to type your own.
// With no options to offer, it's just the box.
const ChoiceField = ({ id, label, value, options, onChange, placeholder, maxLength }) => {
  const [typing, setTyping] = useState(() => !options.length || Boolean(value && !options.some((o) => o.value === value)));

  const choose = (e) => {
    const other = e.target.value === OTHER;
    setTyping(other);
    onChange(other ? "" : e.target.value);
  };

  return (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={id}>{label}</label>
      {options.length > 0 && (
        <select id={id} className={ui.input} value={typing ? OTHER : value} onChange={choose}>
          <option value="">Choose</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label || o.value}</option>
          ))}
          <option value={OTHER}>Other</option>
        </select>
      )}
      {typing && (
        <input
          id={options.length ? undefined : id}
          className={ui.input}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={options.length ? `Your ${label.toLowerCase()}` : undefined}
          maxLength={maxLength}
          autoComplete="off"
        />
      )}
    </div>
  );
};

export default ChoiceField;
