import { useState } from "react";
import styles from "./BarChart.module.css";

// Minimal single-series bar chart built with plain divs (no chart library).
// data: [{ label, value, display }]  - `display` is the tooltip text.
// `topLabel` names the top of the scale, so bar heights can be read.
// `max` fixes the scale (e.g. 100 for percentages, 5 for mood).
const BarChart = ({ data, max, topLabel, height = 160, emptyText = "No data yet." }) => {
  const [hovered, setHovered] = useState(null);

  const top = max ?? Math.max(1, ...data.map((d) => d.value || 0));
  const hasData = data.some((d) => d.value);

  if (!hasData) return <p className={styles.empty}>{emptyText}</p>;

  // Show at most ~6 x-axis labels so they never overlap.
  const labelEvery = Math.ceil(data.length / 6);

  return (
    <div className={styles.chart}>
      <div className={styles.plot} style={{ height }}>
        {topLabel && <span className={styles.topLabel}>{topLabel}</span>}
        {/* one recessive grid line at the halfway mark */}
        <div className={styles.gridLine} style={{ bottom: "50%" }} />
        <div className={styles.gridLine} style={{ bottom: "100%" }} />

        {data.map((d, i) => (
          <div
            key={d.label + i}
            className={styles.column}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
          >
            <div
              className={`${styles.bar} ${hovered === i ? styles.active : ""}`}
              style={{ height: `${((d.value || 0) / top) * 100}%` }}
            />

            {hovered === i && (
              // Bars near the right edge open their tooltip to the left.
              <div className={`${styles.tooltip} ${i > data.length * 0.75 ? styles.tooltipLeft : ""}`}>
                <strong>{d.label}</strong>
                <span>{d.display ?? d.value ?? "—"}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className={styles.axis}>
        {data.map((d, i) => (
          <span key={d.label + i}>{i % labelEvery === 0 ? d.label : ""}</span>
        ))}
      </div>
    </div>
  );
};

export default BarChart;
