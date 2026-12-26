import mongoose from "mongoose";

// The server's own key pair for web push, made once (services/pushService.js).
// Kept in the database so every restart uses the same one: a new pair would
// silently break the devices that already turned reminders on.
const pushKeysSchema = new mongoose.Schema({
  _id: { type: String, default: "vapid" },
  publicKey: { type: String, required: true },
  privateKey: { type: String, required: true },
});

export default mongoose.model("PushKeys", pushKeysSchema);
