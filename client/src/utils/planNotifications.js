// Hook for a future "Your plan for today is ready" notification at 06:00.
// Not built yet: Today calls this whenever it loads a plan, so a later
// version can ask for Notification permission here (or register a push
// subscription) without touching the page.
// eslint-disable-next-line no-unused-vars
export const onPlanLoaded = (day, missions) => {};
