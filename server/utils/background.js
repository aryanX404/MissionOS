// Work that carries on after the response has been sent.
//
// On Vercel the function may be paused as soon as it has answered, so the
// platform has to be told to wait. A normal server just keeps running.
const { waitUntil } = process.env.VERCEL ? await import("@vercel/functions") : {};

export const inBackground = (work, onError) => {
  const job = (async () => work())().catch(onError);
  waitUntil?.(job);
};
