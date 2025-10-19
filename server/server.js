import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import fileUpload from "express-fileupload";

import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import paymentRoutes from "./routes/payments.js";
import adminRoutes from "./routes/admin.js";

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(fileUpload({ limits: { fileSize: 10 * 1024 * 1024 } }));

app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin", adminRoutes);

mongoose
  .connect(process.env.MONGO_URI, { dbName: "penai" })
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ DB error:", err));

app.get("/", (_, res) => res.send("✅ Pen.ai Backend Running"));
app.listen(process.env.PORT || 5000, () =>
  console.log(`🚀 Server started on port ${process.env.PORT || 5000}`)
);
