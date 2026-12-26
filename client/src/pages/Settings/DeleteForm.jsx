import { useState } from "react";
import ui from "../../components/ui/ui.module.css";
import { deleteAccount } from "../../services/userService";

// Confirm with the password, or with the email on Google-only accounts.
const DeleteForm = ({ hasPassword, email, onDeleted }) => {
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      await deleteAccount(hasPassword ? answer : "", hasPassword ? "" : answer);
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form className={ui.form} onSubmit={submit}>
      <p className={ui.secondary}>
        Your goals, tasks, habits and college data will be deleted for good. {hasPassword ? "Enter your password to confirm." : "Type your email to confirm."}
      </p>
      <input
        className={ui.input}
        type={hasPassword ? "password" : "email"}
        placeholder={hasPassword ? "Password" : email || "Email"}
        aria-label={hasPassword ? "Password" : "Email"}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        autoFocus
      />
      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}
      <button className={ui.btnDanger} type="submit" disabled={!answer}>
        Delete everything
      </button>
    </form>
  );
};

export default DeleteForm;
