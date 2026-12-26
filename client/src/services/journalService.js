import { get, post, patch, del } from "./api";

export const getEntries = (search) => get("/journal", search ? { search } : {});
export const createEntry = (entry) => post("/journal", entry);
export const updateEntry = (id, entry) => patch(`/journal/${id}`, entry);
export const deleteEntry = (id) => del(`/journal/${id}`);
