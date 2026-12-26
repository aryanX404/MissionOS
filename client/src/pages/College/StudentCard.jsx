import { Pencil, Plus } from "lucide-react";
import styles from "./College.module.css";
import { plural } from "../../utils/college";
import { isListed, semestersOf, upTo } from "../../utils/degrees";

// The student's ID card, the header of every College page. It fills in as they
// set up. The punches are the semesters of the degree; a typed degree has none,
// because its length isn't known.
const StudentCard = ({ name, college, degree, branch, semester, subjects = [], onEdit }) => {
  const credits = subjects.reduce((sum, s) => sum + (s.credits || 0), 0);
  const missing = [!college && "college", !degree && "degree"].filter(Boolean).join(" and ");
  return (
    <header className={styles.idCard}>
      <div className={styles.idText}>
        <h1 className={styles.idName}>{name}</h1>
        {college && <p className={styles.idCollege}>{college}</p>}
        {degree && <p className={styles.idCollege}>{[degree, branch].filter(Boolean).join(" · ")}</p>}
        {missing && onEdit && (
          <button className={styles.idAdd} type="button" onClick={onEdit}>
            <Plus size={16} aria-hidden="true" /> Add your {missing}
          </button>
        )}
        <p className={styles.idMeta}>{subjects.length ? `${subjects.length} sub · ${plural(credits, "credit")}` : "No subjects yet"}</p>
        {(!degree || isListed(degree)) && (
          <span className={styles.punches} aria-hidden="true">
            {upTo(semestersOf(degree)).map((n) => (
              <span key={n} className={n < semester ? styles.punched : n === semester ? styles.punchNow : ""} />
            ))}
          </span>
        )}
      </div>
      <div className={styles.idSemester}>
        <span>Semester</span>
        <strong key={semester}>{semester}</strong>
        {onEdit && (
          <button className={styles.idEdit} type="button" onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" /> Edit
          </button>
        )}
      </div>
    </header>
  );
};

export default StudentCard;
