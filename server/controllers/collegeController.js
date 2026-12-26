import ClassMark, { MARKS } from "../models/ClassMark.js";
import ClassSlot, { TIME } from "../models/ClassSlot.js";
import CollegeProfile, { isInTerm, termOf } from "../models/CollegeProfile.js";
import Exam, { EXAM_KINDS } from "../models/Exam.js";
import PushSubscription from "../models/PushSubscription.js";
import Subject from "../models/Subject.js";
import findOwned from "../utils/findOwned.js";
import pick from "../utils/pick.js";
import { addDays, daysBetween, isDayKey, toDayKey, weekdayOf } from "../utils/date.js";
import { httpError } from "../middlewares/errorMiddleware.js";
import { isPushEndpoint, publicPushKey, sendPush } from "../services/pushService.js";

const SUBJECT_FIELDS = ["name", "instructor", "credits", "type", "grade"];
const COLORS = 8;

const semesterOf = async (userId) => {
  const profile = await CollegeProfile.findOne({ user: userId }).lean();
  if (!profile) throw httpError(400, "Pick your semester first.");
  return profile.semester;
};

// Everything the College page shows, for the current semester. The client
// works out the percentages from the marks (utils/college.js).
const overview = async (userId) => {
  const profile = await CollegeProfile.findOne({ user: userId }).lean();
  if (!profile) return { semester: null, college: "", degree: "", branch: "", target: 75, terms: [], subjects: [], slots: [], marks: [], exams: [] };
  const mine = { user: userId, semester: profile.semester };
  const [subjects, slots, marks, exams] = await Promise.all([
    Subject.find(mine, { user: 0, __v: 0 }).sort({ createdAt: 1 }).lean(),
    ClassSlot.find(mine, { user: 0, remindedOn: 0, __v: 0 }).sort({ day: 1, start: 1 }).lean(),
    ClassMark.find(mine, { subject: 1, slot: 1, day: 1, status: 1, start: 1, end: 1, room: 1 })
      .sort({ day: 1, start: 1 })
      .lean(),
    Exam.find(mine, { subject: 1, kind: 1, day: 1, time: 1, room: 1 }).sort({ day: 1, time: 1 }).lean(),
  ]);
  const { semester, college = "", degree = "", branch = "", target, terms = [] } = profile;
  return { semester, college, degree, branch, target, terms, ...termOf(profile), subjects, slots, marks, exams };
};

// GET /api/college
export const getCollege = async (req, res) => res.json(await overview(req.user._id));

const MAX_TERM_DAYS = 366;

const checkTerm = (start, end) => {
  if (!isDayKey(start) || !isDayKey(end)) throw httpError(400, "Add both the start and the end of the semester.");
  if (end <= start) throw httpError(400, "The semester has to end after it starts.");
  if (daysBetween(start, end) > MAX_TERM_DAYS) throw httpError(400, "A semester can't be longer than a year.");
};

// PUT /api/college/profile  { semester, college, degree, branch, target, start, end }
// start and end are the dates of that semester; both empty clears them.
export const saveProfile = async (req, res) => {
  const { start, end } = req.body;
  const profile = (await CollegeProfile.findOne({ user: req.user._id })) || new CollegeProfile({ user: req.user._id });
  profile.set(pick(req.body, ["semester", "college", "degree", "branch", "target"]));
  if (start !== undefined || end !== undefined) {
    const others = profile.terms.filter((t) => t.semester !== profile.semester);
    if (start || end) {
      checkTerm(start, end);
      others.push({ semester: profile.semester, start, end });
    }
    profile.terms = others;
  }
  await profile.save();
  res.json(await overview(req.user._id));
};

// ---------------------------------------------------------------------------
// Subjects
// ---------------------------------------------------------------------------

export const createSubject = async (req, res) => {
  const semester = await semesterOf(req.user._id);
  // The first colour no other subject uses (then they repeat).
  const used = await Subject.find({ user: req.user._id, semester }, { color: 1 }).lean();
  const count = (c) => used.filter((s) => s.color === c).length;
  const color = Array.from({ length: COLORS }, (_, i) => i).reduce((best, c) => (count(c) < count(best) ? c : best), 0);

  await Subject.create({ ...pick(req.body, SUBJECT_FIELDS), user: req.user._id, semester, color });
  res.status(201).json(await overview(req.user._id));
};

export const updateSubject = async (req, res) => {
  const subject = await findOwned(Subject, req.params.id, req.user._id);
  subject.set(pick(req.body, SUBJECT_FIELDS));
  await subject.save();
  res.json(await overview(req.user._id));
};

// Its classes, attendance and exams go with it.
export const deleteSubject = async (req, res) => {
  const subject = await findOwned(Subject, req.params.id, req.user._id);
  const its = { user: req.user._id, subject: subject._id };
  await Promise.all([ClassSlot.deleteMany(its), ClassMark.deleteMany(its), Exam.deleteMany(its)]);
  await subject.deleteOne();
  res.json(await overview(req.user._id));
};

// ---------------------------------------------------------------------------
// Timetable
// ---------------------------------------------------------------------------

const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const checkTimes = (start, end) => {
  if (!TIME.test(start) || !TIME.test(end)) throw httpError(400, "Add a start and end time.");
  if (end <= start) throw httpError(400, "The class has to end after it starts.");
};

// Two classes can't overlap. Back to back (10-11, 11-12) is fine.
const checkClash = async ({ userId, semester, days, start, end, except }) => {
  const clash = await ClassSlot.findOne({
    user: userId,
    semester,
    day: { $in: days },
    start: { $lt: end },
    end: { $gt: start },
    ...(except && { _id: { $ne: except } }),
  })
    .populate("subject", "name")
    .lean();
  if (clash) {
    const name = clash.subject?.name || "another class";
    throw httpError(409, `Clashes with ${name} on ${DAY_NAMES[clash.day]}, ${clash.start}–${clash.end}.`);
  }
};

// POST /api/college/slots  { subject, days: [1, 3], start, end, room }
// One class for each day picked.
export const createSlots = async (req, res) => {
  const { start, end, room } = req.body;
  const days = [...new Set(Array.isArray(req.body.days) ? req.body.days : [])];
  if (!days.length || !days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) {
    throw httpError(400, "Pick at least one day.");
  }
  checkTimes(start, end);
  const subject = await findOwned(Subject, req.body.subject, req.user._id);
  const { semester } = subject;
  await checkClash({ userId: req.user._id, semester, days, start, end });
  await ClassSlot.create(days.map((day) => ({ user: req.user._id, semester, subject: subject._id, day, start, end, room })));
  res.status(201).json(await overview(req.user._id));
};

// PATCH /api/college/slots/:id  { subject, day, start, end, room }
export const updateSlot = async (req, res) => {
  const slot = await findOwned(ClassSlot, req.params.id, req.user._id);
  const changes = pick(req.body, ["day", "start", "end", "room"]);
  if (req.body.subject !== undefined) {
    const subject = await findOwned(Subject, req.body.subject, req.user._id);
    if (subject.semester !== slot.semester) throw httpError(400, "That subject is from another semester.");
    changes.subject = subject._id;
  }
  const moved = (changes.day ?? slot.day) !== slot.day || (changes.start ?? slot.start) !== slot.start;
  slot.set(changes);
  if (moved) slot.remindedOn = ""; // a new time gets its own reminder
  checkTimes(slot.start, slot.end);
  await checkClash({
    userId: req.user._id,
    semester: slot.semester,
    days: [slot.day],
    start: slot.start,
    end: slot.end,
    except: slot._id,
  });
  await slot.save();
  res.json(await overview(req.user._id));
};

// Attendance already marked for it stays, so the percentage doesn't change.
export const deleteSlot = async (req, res) => {
  const slot = await findOwned(ClassSlot, req.params.id, req.user._id);
  await slot.deleteOne();
  res.json(await overview(req.user._id));
};

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

// PUT /api/college/marks  { slot, day, status }   status null clears the mark.
// Safe to repeat: the app may send it again after being offline.
export const setMark = async (req, res) => {
  const { slot: slotId, day, status } = req.body;
  if (!isDayKey(day)) throw httpError(400, "Pick a day.");
  // One day of slack: the user's "today" can be ahead of the server's.
  if (day > addDays(toDayKey(), 1)) throw httpError(400, "You can't mark a class that hasn't happened yet.");
  if (status !== null && !MARKS.includes(status)) throw httpError(400, "Mark it present, absent or no class.");

  const key = { user: req.user._id, slot: String(slotId), day };
  if (status === null) {
    await ClassMark.deleteOne(key);
    return res.json({ ok: true });
  }

  // Already marked: change it, even if the class has left the timetable since.
  const changed = await ClassMark.updateOne(key, { status }, { runValidators: true });
  if (changed.matchedCount) return res.json({ ok: true });

  const slot = await findOwned(ClassSlot, slotId, req.user._id);
  if (weekdayOf(day) !== slot.day) throw httpError(400, "That class isn't on this day.");
  const profile = await CollegeProfile.findOne({ user: req.user._id }).lean();
  if (profile?.semester === slot.semester && !isInTerm(termOf(profile), day)) {
    throw httpError(400, "That day is outside your semester.");
  }
  await ClassMark.updateOne(
    key,
    { $set: { status, ...pick(slot, ["semester", "subject", "start", "end", "room"]) } },
    { upsert: true, runValidators: true },
  );
  res.json({ ok: true });
};

// ---------------------------------------------------------------------------
// Exams
// ---------------------------------------------------------------------------

// PUT /api/college/exams  { subject, kind, day, time, room }
// Adds the exam, or changes it when that subject already has one of this kind.
export const saveExam = async (req, res) => {
  const { kind, day } = req.body;
  if (!EXAM_KINDS.includes(kind)) throw httpError(400, "Pick which exam this is.");
  if (!isDayKey(day)) throw httpError(400, "Add the exam date.");
  const subject = await findOwned(Subject, req.body.subject, req.user._id);
  await Exam.findOneAndUpdate(
    { user: req.user._id, subject: subject._id, kind },
    { $set: { semester: subject.semester, day, ...pick(req.body, ["time", "room"]) } },
    { upsert: true, runValidators: true },
  );
  res.json(await overview(req.user._id));
};

export const deleteExam = async (req, res) => {
  const exam = await findOwned(Exam, req.params.id, req.user._id);
  await exam.deleteOne();
  res.json(await overview(req.user._id));
};

// ---------------------------------------------------------------------------
// Reminders (web push)
// ---------------------------------------------------------------------------

// GET /api/college/push -> the key the browser needs to turn reminders on.
export const getPushKey = async (req, res) => res.json({ publicKey: await publicPushKey() });

// POST /api/college/push  { endpoint, keys: { p256dh, auth }, welcome }
// `welcome`: also send a first notification, so the student sees it works.
export const subscribePush = async (req, res) => {
  const { endpoint, keys, welcome } = req.body;
  if (!isPushEndpoint(endpoint) || typeof keys?.p256dh !== "string" || typeof keys?.auth !== "string") {
    throw httpError(400, "This browser can't receive reminders.");
  }
  await PushSubscription.findOneAndUpdate(
    { endpoint },
    { user: req.user._id, keys: { p256dh: keys.p256dh, auth: keys.auth } },
    { upsert: true, runValidators: true },
  );
  if (welcome) {
    sendPush(req.user._id, {
      title: "Class reminders are on",
      body: "You'll get one 15 minutes before each class, with the instructor and room.",
      tag: "class-welcome",
      url: "/college",
    }).catch((error) => console.error(`Push failed: ${error.message}`));
  }
  res.status(201).json({ ok: true });
};

// DELETE /api/college/push  { endpoint }
export const unsubscribePush = async (req, res) => {
  await PushSubscription.deleteOne({ user: req.user._id, endpoint: String(req.body?.endpoint || "") });
  res.json({ ok: true });
};
