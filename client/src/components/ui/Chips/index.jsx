import styles from "./Chips.module.css";

// Choice chips. value: array of picked options. multi: pick several, else one
// (tapping the picked one again clears it).
const Chips = ({ options, value = [], multi = false, onChange, label, size }) => {
  const toggle = (option) => {
    const on = value.includes(option);
    if (multi) onChange(on ? value.filter((v) => v !== option) : [...value, option]);
    else onChange(on ? [] : [option]);
  };

  return (
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map((option) => {
        const on = value.includes(option);
        return (
          <button
            key={option}
            type="button"
            className={`${styles.chip} ${on ? styles.on : ""} ${size === "small" ? styles.small : ""}`}
            aria-pressed={on}
            onClick={() => toggle(option)}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
};

export default Chips;
