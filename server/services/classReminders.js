// "Thermodynamics in 15 min": every minute, look for classes that start within
// the next 15 minutes and notify the student's devices once per class.
// Runs on the server, so the server has to be running at that time.
import cron from "node-cron";
import ClassMark from "../models/ClassMark.js";
import ClassSlot from "../models/ClassSlot.js";
import CollegeProfile, { isInTerm, termOf } from "../models/CollegeProfile.js";
import PushSubscription from "../models/PushSubscription.js";
import User from "../models/User.js";
import { clockInZone } from "../utils/date.js";
import { sendPush } from "./pushService.js";

export const REMIND_MINUTES = 15;

const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// "2 PM", "2:30 PM"
const clock = (time) => {
  const hour = Number(time.slice(0, 2));
  const minutes = time.slice(3);
  return `${hour % 12 || 12}${minutes === "00" ? "" : `:${minutes}`} ${hour < 12 ? "AM" : "PM"}`;
};

// "9 – 10 AM", "11 AM – 12:30 PM", as the College tab shows it
const clockRange = (start, end) => {
  const [from, to] = [clock(start), clock(end)];
  return `${from.slice(-2) === to.slice(-2) ? from.slice(0, -3) : from} – ${to}`;
};

// What the notification says: subject, then instructor, then room and time.
export const reminderMessage = (slot, subject, minutes, day) => ({
  title: `${subject.name} in ${minutes} min`,
  body: [subject.instructor, [slot.room, clockRange(slot.start, slot.end)].filter(Boolean).join(" · ")]
    .filter(Boolean)
    .join("\n"),
  tag: `class-${slot._id}-${day}`,
  url: "/college",
});

const remindUser = async (user, profile, now) => {
  const { day, weekday, time } = clockInZone(user.timezone, now);
  if (!isInTerm(termOf(profile), day)) return 0; // holidays
  const minuteNow = toMinutes(time);
  const until = toTime(Math.min(minuteNow + REMIND_MINUTES, 23 * 60 + 59));

  // A range, not an exact minute: a restart or a slow minute still reminds.
  const slots = await ClassSlot.find({
    user: user._id,
    semester: profile.semester,
    day: weekday,
    start: { $gt: time, $lte: until },
    remindedOn: { $ne: day },
  })
    .populate("subject", "name instructor")
    .lean();

  let sent = 0;
  for (const slot of slots) {
    if (!slot.subject) continue;
    if (await ClassMark.exists({ user: user._id, slot: slot._id, day, status: "cancelled" })) continue;
    // Claim it first, so a second server or an overlapping run can't repeat it.
    const claim = await ClassSlot.updateOne({ _id: slot._id, remindedOn: { $ne: day } }, { remindedOn: day });
    if (!claim.modifiedCount) continue;
    const minutes = toMinutes(slot.start) - minuteNow;
    sent += await sendPush(user._id, reminderMessage(slot, slot.subject, minutes, day), { ttl: minutes * 60 });
  }
  return sent;
};

export const sendClassReminders = async (now = new Date()) => {
  const userIds = await PushSubscription.distinct("user");
  if (!userIds.length) return 0;
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: userIds } }, { timezone: 1 }).lean(),
    CollegeProfile.find({ user: { $in: userIds } }, { user: 1, semester: 1, terms: 1 }).lean(),
  ]);
  const profileOf = new Map(profiles.map((p) => [String(p.user), p]));

  const counts = await Promise.all(
    users
      .filter((u) => profileOf.has(String(u._id)))
      .map((u) =>
        remindUser(u, profileOf.get(String(u._id)), now).catch((error) => {
          console.error(`Class reminder failed for user ${u._id}: ${error.message}`);
          return 0;
        }),
      ),
  );
  return counts.reduce((a, b) => a + b, 0);
};

export const startClassReminders = () => {
  cron.schedule("* * * * *", () => sendClassReminders().catch((e) => console.error(`Class reminders: ${e.message}`)), {
    name: "class-reminders",
    noOverlap: true,
  });
};
