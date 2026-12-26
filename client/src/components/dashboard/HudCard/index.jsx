import styles from "./HudCard.module.css";

// Dashboard panel: title, optional status text on the right, then content.
const HudCard = ({ title, status, children }) => (
  <section className={styles.card}>
    <div className={styles.header}>
      <h2>{title}</h2>
      {status && <span className={styles.status}>{status}</span>}
    </div>

    {children}
  </section>
);

export default HudCard;
