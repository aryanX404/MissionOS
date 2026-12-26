import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import styles from "./PageHeader.module.css";

// Title + subtitle on the left, optional action buttons on the right.
// back: { to, label } for a link to the page before, above the title.
const PageHeader = ({ title, subtitle, back, children }) => (
  <div className={styles.header}>
    <div>
      {back && (
        <Link className={styles.back} to={back.to}>
          <ArrowLeft size={16} aria-hidden="true" /> {back.label}
        </Link>
      )}
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>

    {children && <div className={styles.actions}>{children}</div>}
  </div>
);

export default PageHeader;
