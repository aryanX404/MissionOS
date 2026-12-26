// The short lines Today says back: when a lighter day is asked for, and when
// skips add up. They tease the to-do list, never the person.
import { getStoredUser } from "./storage";
import { CALL_ME, labelFor } from "../components/profile/options";

// "Boss Aryan", the same name the notifications use.
export const callName = (user = getStoredUser()) => {
  const first = (user?.name || "").trim().split(/\s+/)[0];
  const callMe = user?.profile?.callMe || "boss";
  return [callMe !== "name" && labelFor(CALL_ME, callMe), first].filter(Boolean).join(" ") || "Boss";
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// next: the task that's up now (or undefined).
export const lighterPep = (next) => {
  const name = callName();
  const task = next ? `“${next.title}”` : "the next task";
  return pick([
    { title: `A lighter day, ${name}?`, text: `But ${task} was so excited to meet you. Give it 10 minutes. If it still feels heavy, we'll talk.` },
    { title: `Hold on, ${name}`, text: `You've handled worse than ${task}. Start it, just the first step, and see who blinks first.` },
    { title: `${name}, the sofa will wait`, text: `It has nowhere to be. ${task} only needs a start, and starting is the hard part.` },
    { title: `Plot twist, ${name}?`, text: `The hero asks for a lighter day, then does ${task} anyway. I'd watch that film.` },
    { title: `Really, ${name}?`, text: `Future you is already bragging about today. Let's not make them edit the story. ${task}, 10 minutes, go.` },
    { title: `${name}, quick check`, text: `Tired, or is ${task} just looking at you funny? If it's the second one, look back at it.` },
  ]);
};

export const skipPep = () => {
  const name = callName();
  return pick([
    `The skip button needs a rest, ${name}. One small task?`,
    `That's a few skips, ${name}. They'll all be back tomorrow, with friends.`,
    `${name}, skipping isn't cardio. Pick the easiest one left.`,
    `Tomorrow just asked for a word, ${name}. Save it one task?`,
  ]);
};
