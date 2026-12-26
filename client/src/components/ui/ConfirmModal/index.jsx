import Modal from "../Modal";
import ui from "../ui.module.css";
import styles from "./ConfirmModal.module.css";

// "Are you sure?" dialog. `tone` picks the confirm button's style.
const ConfirmModal = ({
  isOpen,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  tone = "danger",
  onConfirm,
  onCancel,
}) => (
  <Modal isOpen={isOpen} title={title} onClose={onCancel} width={440}>
    <p className={ui.secondary}>{message}</p>

    <div className={styles.actions}>
      <button className={ui.btnGhost} onClick={onCancel} autoFocus>
        {cancelText}
      </button>
      <button className={tone === "danger" ? styles.confirm : ui.btn} onClick={onConfirm}>
        {confirmText}
      </button>
    </div>
  </Modal>
);

export default ConfirmModal;
