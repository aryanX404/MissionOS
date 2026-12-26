import { get, post, del } from "./api";
import { todayKey } from "../utils/date";

export const getMessages = () => get("/coach/messages");
export const sendMessage = (content) => post("/coach/messages", { content, day: todayKey() });
export const clearMessages = () => del("/coach/messages");
export const newChat = () => post("/coach/new-chat");
// action: "apply" | "ignore". Only "apply" changes today's plan.
export const answerProposal = (messageId, action) => post(`/coach/messages/${messageId}/proposal`, { action });
