import styles from "./PageHeader.module.css";

// Title + subtitle on the left, optional action buttons on the right.
const PageHeader = ({ title, subtitle, children }) => (
  <div className={styles.header}>
    <div>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>

    {children && <div className={styles.actions}>{children}</div>}
  </div>
);

export default PageHeader;
