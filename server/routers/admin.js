import express from "express";
import dotenv from "dotenv";
import Payment from "../models/Payment.js";
import User from "../models/User.js";

dotenv.config();
const router = express.Router();

// Admin login
router.post("/login", (req, res) => {
  const { phone, password } = req.body;
  if (phone === process.env.ADMIN_PHONE && password === process.env.ADMIN_PASSWORD)
    return res.json({ admin: true });
  res.status(401).json({ error: "Unauthorized" });
});

// Get all payments
router.get("/payments", async (_, res) => {
  const payments = await Payment.find();
  res.json(payments);
});

// Confirm payment
router.post("/confirm/:id", async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) return res.status(404).json({ error: "Not found" });
  payment.status = "confirmed";
  await payment.save();

  const user = await User.findById(payment.userId);
  if (user) {
    user.plan = payment.plan;
    user.planStart = new Date();
    await user.save();
  }
  res.json({ message: "Payment confirmed and plan activated" });
});

export default router;
