import Modal from "../../../../components/ui/Modal";
import GoalForm from "../GoalForm";

// Create or edit a goal in a modal. Pass `goal` to edit.
const GoalModal = ({ isOpen, onClose, onSubmit, title, goal }) => (
  <Modal isOpen={isOpen} title={title} onClose={onClose} width={620}>
    <GoalForm
      initialGoal={goal}
      onSubmit={onSubmit}
      submitLabel={goal ? "Save Changes" : "Create Goal"}
    />
  </Modal>
);

export default GoalModal;
