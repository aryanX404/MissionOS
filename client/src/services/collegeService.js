import { get, post, put, patch, del } from "./api";

// Every change returns the whole College overview again:
// { semester, college, degree, branch, target, terms, start, end, subjects, slots, marks, exams }
export const getCollege = () => get("/college");
export const saveCollegeProfile = (updates) => put("/college/profile", updates);

export const createSubject = (subject) => post("/college/subjects", subject);
export const updateSubject = (id, updates) => patch(`/college/subjects/${id}`, updates);
export const deleteSubject = (id) => del(`/college/subjects/${id}`);

// days: [1, 3] adds the class on Monday and Wednesday.
export const createSlots = (slot) => post("/college/slots", slot);
export const updateSlot = (id, updates) => patch(`/college/slots/${id}`, updates);
export const deleteSlot = (id) => del(`/college/slots/${id}`);

// status: present | absent | cancelled, or null to clear it.
export const setClassMark = (slot, day, status) => put("/college/marks", { slot, day, status });

// Adds or changes a subject's exam: { subject, kind, day, time, room }
export const saveExam = (exam) => put("/college/exams", exam);
export const deleteExam = (id) => del(`/college/exams/${id}`);

export const getPushKey = () => get("/college/push");
export const savePushDevice = (subscription, welcome) => post("/college/push", { ...subscription, welcome });
export const removePushDevice = (endpoint) => del("/college/push", { endpoint });
