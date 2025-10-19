import express from "express";
import Chat from "../models/Chat.js";
import { callGemini } from "../utils/gemini.js";
import { checkRateLimit } from "../utils/rateLimiter.js";

const router = express.Router();

router.post("/", async (req, res) => {
  const { userId, prompt, plan } = req.body;

  if (!checkRateLimit(userId, plan))
    return res.status(429).json({ error: "API limit reached for your plan" });

  const reply = await callGemini(prompt);
  let chat = await Chat.findOne({ userId });
  if (!chat) chat = new Chat({ userId, messages: [] });
  chat.messages.push({ role: "user", text: prompt });
  chat.messages.push({ role: "model", text: reply });
  await chat.save();

  res.json({ reply });
});

export default router;
