import express from "express";
import User from "../models/User.js";
const router = express.Router();

// Register
router.post("/register", async (req, res) => {
  try {
    const user = new User(req.body);
    await user.save();
    res.json({ message: "Registration successful" });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  const { phone, password } = req.body;
  const user = await User.findOne({ phone });
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.password !== password)
    return res.status(401).json({ error: "Wrong password" });
  res.json(user);
});

export default router;
