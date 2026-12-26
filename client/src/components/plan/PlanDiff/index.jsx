import { AlertTriangle, ArrowUpDown, Info, Minus, Pencil, Plus } from "lucide-react";
import styles from "./PlanDiff.module.css";

const ICONS = { added: Plus, removed: Minus, changed: Pencil, moved: ArrowUpDown, warning: AlertTriangle, note: Info };
const WORDS = { added: "Added", removed: "Removed", changed: "Changed", moved: "Moved", warning: "Warning", note: "Note" };

// The changes a new plan makes, before Apply: [{ type, title, detail }]
// (utils/planDiff.js).
const PlanDiff = ({ diff }) => {
  if (!diff.length) return <p className={styles.none}>No changes yet.</p>;
  return (
    <ul className={styles.diff} aria-label="Changes to the plan">
      {diff.map((d, i) => {
        const Icon = ICONS[d.type] || Info;
        return (
          <li key={`${d.type}-${d.title}-${i}`} className={`${styles.row} ${styles[d.type]}`}>
            <Icon size={15} aria-hidden="true" className={styles.icon} />
            <span>
              <span className="sr-only">{WORDS[d.type] || "Note"}: </span>
              <strong>{d.type === "moved" ? "Order" : d.title}</strong>
              {d.detail && <span className={styles.detail}> · {d.detail}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

export default PlanDiff;
