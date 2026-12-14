import { get, post, del } from "./api";
import { todayKey } from "../utils/date";

export const getMessages = () => get("/coach/messages");
export const sendMessage = (content) => post("/coach/messages", { content, day: todayKey() });
export const clearMessages = () => del("/coach/messages");
