import { RefreshCw } from "lucide-react";
import styles from "./RoadmapSection.module.css";
import ui from "../../../../../components/ui/ui.module.css";
import { formatDay } from "../../../../../utils/date";

// The goal's phases as a vertical timeline.
const RoadmapSection = ({ roadmap, generating, onGenerate }) => (
  <section className={styles.card}>
    <div className={styles.head}>
      <h2>Roadmap</h2>
      {roadmap.length > 0 && (
        <button className={styles.regen} onClick={onGenerate} disabled={generating} title="New roadmap" aria-label="New roadmap">
          <RefreshCw size={15} aria-hidden="true" />
        </button>
      )}
    </div>

    {roadmap.length === 0 ? (
      <div className={ui.empty}>
        <p>No roadmap yet</p>
        <button className={ui.btn} onClick={onGenerate} disabled={generating}>
          {generating ? "Making roadmap…" : "Make roadmap"}
        </button>
      </div>
    ) : (
      <ol className={styles.timeline}>
        {roadmap.map((phase) => (
          <li key={phase._id} className={`${styles.phase} ${styles[phase.status]}`}>
            <div className={styles.marker}>{phase.phaseNumber}</div>

            <div className={styles.body}>
              <h3>
                {phase.title}
                {phase.status === "active" && <span className={styles.now}> · now</span>}
              </h3>
              <p>{phase.description}</p>
              {phase.focus.length > 0 && <p className={styles.focus}>{phase.focus.join(" · ")}</p>}
              <span className={styles.dates}>
                {formatDay(phase.startDate)} – {formatDay(phase.endDate)}
              </span>
            </div>
          </li>
        ))}
      </ol>
    )}
  </section>
);

export default RoadmapSection;
