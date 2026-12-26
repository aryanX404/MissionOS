// Each subject keeps one colour everywhere: timetable, tickets, attendance.
// The hue feeds .tint in College.module.css, which handles light and dark.
const HUES = [265, 155, 45, 330, 210, 95, 15, 300];
export const tint = (subject) => ({ "--hue": HUES[(subject?.color ?? 0) % HUES.length] });
