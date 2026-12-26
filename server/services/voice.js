// How MissionOS talks in notifications: funny, warm and a bit pushy. It teases
// the to-do list, never the person. {name} is filled in here, so the user's
// name isn't sent to the AI.

const TITLES = { boss: "Boss", champ: "Champ", captain: "Captain", king: "King", queen: "Queen" };

// "Boss Aryan", or just "Aryan" (Settings: "What should we call you?").
export const callName = (user) => {
  const first = String(user?.name || "").trim().split(/\s+/)[0];
  const title = TITLES[user?.profile?.callMe || "boss"] || "";
  return [title, first].filter(Boolean).join(" ") || "Boss";
};

export const MORNING_LINES = [
  { title: "{name}, the plan is ready", body: "{count}, hardest one first. Smash it before the chai gets cold." },
  { title: "Good morning, {name}", body: "Up first: {first}. Get that one done and the rest of the day is a victory lap." },
  { title: "{name}, your mission has landed", body: "{count} today. This message will not self-destruct, so no excuses." },
  { title: "Rise and conquer, {name}", body: "{first} thinks it's tough. It hasn't met you yet." },
  { title: "Fresh plan, {name}", body: "{count}, zero drama. Start with the big one while your brain is still fresh." },
  { title: "{name}, we're live", body: "The to-do list woke up at 5. It's a little scared of you today." },
  { title: "Today's line-up, {name}", body: "Opening act: {first}. After that, the rest is just the encore." },
  { title: "{name}, 5 AM report", body: "Plan: done. Coffee: your department. First target: {first}." },
  { title: "New day, new wins, {name}", body: "{count} between you and a very smug evening." },
  { title: "{name}, your future self called", body: "They said thanks in advance for finishing: {first}." },
  { title: "Game on, {name}", body: "{count} on the board. Go for the hardest shot first." },
  { title: "{name}, the runway is clear", body: "{first} is up first. Seat belt on, phone face down, go." },
];

export const NUDGE_LINES = [
  { title: "{name}, a word about today", body: "Your tasks have formed a support group. Rescue just one: {smallest}." },
  { title: "Attendance check, {name}", body: "Tasks present: {open}. You: missing. Start with {smallest}, then we're friends again." },
  { title: "{name}, the skip button needs a rest", body: "It's done more reps than anyone today. Your turn: {smallest}." },
  { title: "Okay {name}, serious face on", body: "Skipping is turning into a habit, and it isn't one you're tracking. {smallest}. Now." },
  { title: "{name}, tomorrow just complained", body: "It says today keeps sending it work. Take one back: {smallest}." },
  { title: "Plot twist time, {name}", body: "The day looks lost, then you finish {smallest}. The crowd goes wild." },
  { title: "{name}, no more snoozing goals", body: "You set these goals for a reason. {smallest} is all I'm asking for tonight." },
  { title: "Breaking news, {name}", body: "Local task still waiting. Witnesses say it only needs {minutes} minutes: {smallest}." },
];

const shorten = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");

// The AI is told to be kind; this makes sure. Anything that insults, or brings
// up gender or looks, is replaced by one of the lines above.
const UNKIND =
  /\b(lazy|loser|pathetic|stupid|idiot|dumb|useless|worthless|weak(ling)?|failure|disgrace|embarrass\w*|asham\w*|shame|coward|wom[ae]n|girls?|boys?|m[ae]n|man up|sissy|fat|ugly|hate|kill|die)\b/i;

// The title and body to send. `ai`: the AI's { title, body } or null.
// `recent`: titles used in the last days, so lines don't repeat.
export const compose = (ai, lines, { user, recent = [], ...values }) => {
  const usable = ai?.title && ai?.body && !UNKIND.test(`${ai.title} ${ai.body}`) && !recent.includes(ai.title);
  const fresh = lines.filter((l) => !recent.includes(l.title));
  const pool = fresh.length ? fresh : lines;
  const line = usable ? ai : pool[Math.floor(Math.random() * pool.length)];
  const all = { name: callName(user), ...values };
  return {
    line: line.title, // before the name goes in, to compare with later
    title: shorten(fill(line.title, all), 65),
    body: shorten(fill(line.body, all), 170),
  };
};
