import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import attendanceRoutes from "./routes/attendance.js";
import leaveRoutes from "./routes/leaves.js";
import adminRoutes from "./routes/admin.js";
import managerRoutes from "./routes/manager.js";

// ---------- ตรวจค่าตั้งต้น: ขาดอะไรให้หยุดทันที ดีกว่าไปพังตอนมีคนใช้ ----------
const REQUIRED_ENV = ["MONGO_URI", "JWT_SECRET", "GOOGLE_CLIENT_ID", "CLIENT_URL"];
const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`ขาดค่าใน .env / Environment: ${missing.join(", ")}`);
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 4001;

const allowedOrigins = process.env.CLIENT_URL
  .split(",")
  .map((s) => s.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const app = express();
app.set("trust proxy", 1);
app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      cb(null, !origin || allowedOrigins.includes(origin));
    },
  })
);
app.use(express.json({ limit: "100kb" }));

app.get("/health", (_req, res) =>
  res.json({ ok: true, db: mongoose.connection.readyState === 1 })
);

app.use(
  "/api/auth/google",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่" },
  })
);

// ---------- routes ----------
app.use("/api/auth", authRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/manager", managerRoutes);

app.use("/api", (_req, res) => res.status(404).json({ message: "ไม่พบ API นี้" }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: "เกิดข้อผิดพลาดที่เซิร์ฟเวอร์" });
});

// ---------- start ----------
try {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("เชื่อมต่อ MongoDB สำเร็จ");
} catch (e) {
  console.error("เชื่อมต่อ MongoDB ไม่สำเร็จ:", e.message);
  process.exit(1);
}

const server = app.listen(PORT, () => console.log(`API พร้อมใช้งานที่พอร์ต ${PORT}`));

function shutdown(signal) {
  console.log(`${signal}: กำลังปิดระบบ...`);
  server.close(async () => {
    await mongoose.connection.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref(); // ถ้าปิดไม่ลงใน 10 วินาที บังคับออก
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));