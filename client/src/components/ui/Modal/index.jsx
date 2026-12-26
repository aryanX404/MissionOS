import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import styles from "./Modal.module.css";

// A dialog in the middle of the screen; on phones it opens as a bottom sheet.
// Generic modal: <Modal isOpen title="..." onClose={...}>content</Modal>
const Modal = ({ isOpen, title, onClose, children, width = 560 }) => {
  const dialog = useRef(null);

  // Focus moves into the dialog when it opens, and back to the button that
  // opened it when it closes (unless a field took it with autoFocus).
  useEffect(() => {
    if (!isOpen) return;
    const before = document.activeElement;
    if (!dialog.current.contains(before)) dialog.current.focus();
    return () => before?.isConnected && before.focus();
  }, [isOpen]);

  // Tab stays inside the dialog.
  const keepFocusInside = (e) => {
    if (e.key !== "Tab") return;
    const items = dialog.current.querySelectorAll(
      "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)"
    );
    const first = items[0];
    const last = items[items.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || at === dialog.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // Close with the Escape key.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  // The page behind doesn't scroll while the dialog is open.
  useEffect(() => {
    if (!isOpen) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onMouseDown={onClose}>
      {/* stopPropagation: clicks inside the modal shouldn't close it */}
      <div
        ref={dialog}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        style={{ maxWidth: width }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={keepFocusInside}
      >
        <div className={styles.header}>
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.body}>{children}</div>
      </div>
    </div>
  );
};

export default Modal;
