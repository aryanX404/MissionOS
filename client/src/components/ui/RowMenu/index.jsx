import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import styles from "./RowMenu.module.css";

// The "⋯" button on a row, with a small menu of actions.
// items: [{ label, onSelect, danger? }]. Closes on Escape or a click outside.
const RowMenu = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !root.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    // Focus the first item, like a native menu.
    root.current?.querySelector("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className={styles.root} ref={root}>
      <button
        ref={button}
        className={styles.trigger}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title="More"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {/* Phone: the menu is a sheet, over a dimmed page. */}
      {open && <span className={styles.backdrop} onClick={() => setOpen(false)} />}
      {open && (
        <span className={styles.menu} role="menu">
          {items.map((item) => (
            <button
              key={item.label}
              role="menuitem"
              className={item.danger ? styles.danger : styles.item}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </span>
      )}
    </span>
  );
};

export default RowMenu;
