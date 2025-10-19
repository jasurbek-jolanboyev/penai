import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  phone: { type: String, unique: true },
  name: String,
  surname: String,
  address: String,
  passport: String,
  password: String,
  plan: { type: String, default: "basic" },
  planStart: Date,
  referralBy: String,
  deviceIds: [String],
});

export default mongoose.model("User", userSchema);
