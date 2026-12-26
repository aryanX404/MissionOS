import JournalEntry from "../models/JournalEntry.js";
import findOwned from "../utils/findOwned.js";
import pick from "../utils/pick.js";
import { dayKeyFrom, isDayKey } from "../utils/date.js";

const ENTRY_FIELDS = ["title", "content", "mood", "tags", "day"];

// GET /api/journal?search=text&limit=50
export const getEntries = async (req, res) => {
  const filter = { user: req.user.id };

  if (req.query.search) {
    // Escape regex characters so a search for "c++" doesn't crash.
    const safe = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(safe, "i");
    filter.$or = [{ title: regex }, { content: regex }, { tags: regex }];
  }

  const entries = await JournalEntry.find(filter)
    .sort({ day: -1, createdAt: -1 })
    .limit(Math.min(Number(req.query.limit) || 50, 200));

  res.json(entries);
};

export const createEntry = async (req, res) => {
  const data = pick(req.body, ENTRY_FIELDS);
  if (!isDayKey(data.day)) data.day = dayKeyFrom();

  const entry = await JournalEntry.create({ ...data, user: req.user.id });
  res.status(201).json(entry);
};

export const updateEntry = async (req, res) => {
  const entry = await findOwned(JournalEntry, req.params.id, req.user.id);
  entry.set(pick(req.body, ENTRY_FIELDS));
  await entry.save();
  res.json(entry);
};

export const deleteEntry = async (req, res) => {
  const entry = await findOwned(JournalEntry, req.params.id, req.user.id);
  await entry.deleteOne();
  res.json({ message: "Entry deleted.", id: entry._id });
};
