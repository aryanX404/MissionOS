import { useEffect } from "react";
import { X } from "lucide-react";
import styles from "./Modal.module.css";

// Generic modal: <Modal isOpen title="..." onClose={...}>content</Modal>
const Modal = ({ isOpen, title, onClose, children, width = 560 }) => {
  // Close with the Escape key.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onMouseDown={onClose}>
      {/* stopPropagation: clicks inside the modal shouldn't close it */}
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ maxWidth: width }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className={styles.body}>{children}</div>
      </div>
    </div>
  );
};

export default Modal;
