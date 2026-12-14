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
