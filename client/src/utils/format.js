const SYMBOLS = { INR: "₹", USD: "$", EUR: "€", GBP: "£", JPY: "¥" };

export const CURRENCIES = Object.keys(SYMBOLS);

export const formatMoney = (amount, currency = "INR") =>
  `${SYMBOLS[currency] || ""}${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const MOODS = [
  { value: 1, emoji: "😞", label: "Rough" },
  { value: 2, emoji: "😕", label: "Low" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😄", label: "Great" },
];

export const moodEmoji = (value) => MOODS.find((m) => m.value === Math.round(value))?.emoji || "—";

// "14:05" (how times are saved) as people say it: "2:05 PM"
export const clock = (time) => {
  const [h, m] = time.split(":");
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? "AM" : "PM"}`;
};

// Shorter, for tight places: "2 PM", "2:30 PM", never broken over two lines
export const clockShort = (time) => clock(time).replace(":00", "").replace(" ", "\u00a0");

// "9 – 10 AM", "11 AM – 12:30 PM"
export const clockRange = (start, end) => {
  const [from, to] = [clockShort(start), clockShort(end)];
  return `${from.slice(-2) === to.slice(-2) ? from.slice(0, -3) : from} – ${to}`;
};
