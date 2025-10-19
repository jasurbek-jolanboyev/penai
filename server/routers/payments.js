import express from "express";
import Payment from "../models/Payment.js";
const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { userId, plan } = req.body;
    const file = req.files?.receipt;
    if (!file) return res.status(400).json({ error: "No receipt uploaded" });

    const url = `data:${file.mimetype};base64,${file.data.toString("base64")}`;
    const payment = new Payment({ userId, plan, receiptUrl: url });
    await payment.save();
    res.json({ message: "Payment submitted, awaiting approval" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
