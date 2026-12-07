import { Router } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import WorkExtension from "../models/WorkExtension.js";
import { dateKey, isValidKey } from "../lib/week.js";
import { payInfo } from "../lib/pay.js";
import { parseSchedule, TIME } from "../lib/schedule.js";

// ติดตั้งใต้ /api/manager/staff จึงผ่าน requireAuth + requireManager ของ router แม่ (manager.js) แล้ว
const router = Router();

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const bad = (res, message, status = 400) => res.status(status).json({ message });
const isId = (v) => mongoose.isValidObjectId(v);

const scheduleOut = (u) => (u.schedule ?? []).map((e) => ({ day: e.day, start: e.start, end: e.end }));
const extOut = (e) => ({
  id: e.id, date: e.date, startTime: e.startTime, endTime: e.endTime,
  note: e.note, createdByName: e.createdByName,
});

// รายชื่อพนักงานพร้อมข้อมูลสำหรับหน้ากำหนดเงินเดือน
router.get("/", wrap(async (_req, res) => {
  const users = await User.find().sort({ name: 1 });
  res.json({
    rows: users.map((u) => ({
      id: u.id,
      name: u.name,
      googleName: u.googleName || u.name, // ชื่อจากบัญชี Google (เก็บแยกจากชื่อที่ใช้ในระบบ)
      nameEdited: !!u.nameEdited,
      email: u.email,
      picture: u.picture,
      hourlyRate: payInfo(u.salary).hourlyRate,
      schedule: scheduleOut(u),
    })),
  });
}));

// แก้ชื่อพนักงานที่ใช้ในระบบ (แยกจากชื่อ Google) ส่งค่าว่างเพื่อกลับไปใช้ชื่อจาก Google
router.put("/:id/name", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "ไม่พบพนักงาน", 404);
  if (typeof req.body.name !== "string") return bad(res, "ชื่อไม่ถูกต้อง");
  const name = req.body.name.replace(/\s+/g, " ").trim();
  if (name.length > 100) return bad(res, "ชื่อยาวเกินไป (ไม่เกิน 100 ตัวอักษร)");

  const user = await User.findById(req.params.id);
  if (!user) return bad(res, "ไม่พบพนักงาน", 404);

  if (!user.googleName) user.googleName = user.name; // ครั้งแรกที่แก้ เก็บชื่อเดิม (ซึ่งมาจาก Google) ไว้
  if (name === "") {
    user.name = user.googleName;
    user.nameEdited = false;
  } else {
    user.name = name;
    user.nameEdited = true;
  }
  await user.save();
  res.json({ name: user.name, googleName: user.googleName, nameEdited: user.nameEdited });
}));

// กำหนดเวลาทำงานรายวัน (ประจำสัปดาห์) ส่งอาร์เรย์ว่างเพื่อล้างตาราง (กลับไปนับทุกชั่วโมงที่ทำจริง)
router.put("/:id/schedule", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "ไม่พบพนักงาน", 404);
  const schedule = parseSchedule(req.body.schedule);
  if (schedule === undefined)
    return bad(res, "ตารางเวลาทำงานไม่ถูกต้อง (เวลาเริ่มต้องน้อยกว่าเวลาสิ้นสุด และวันห้ามซ้ำ)");

  const user = await User.findById(req.params.id);
  if (!user) return bad(res, "ไม่พบพนักงาน", 404);
  user.schedule = schedule.length ? schedule : undefined;
  await user.save();
  res.json({ schedule: scheduleOut(user) });
}));

// ---------- เวลาทำงานเพิ่มเฉพาะวัน ----------
// รายการของพนักงาน (ย้อนหลัง 14 วันถึงอนาคต) ใหม่สุดก่อน
router.get("/:id/extensions", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "ไม่พบพนักงาน", 404);
  const since = new Date(Date.now() - 14 * 86400000);
  const items = await WorkExtension.find({
    userId: req.params.id, status: "active", date: { $gte: dateKey(since) },
  }).sort({ date: -1, startTime: 1 });
  res.json(items.map(extOut));
}));

router.post("/:id/extensions", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "ไม่พบพนักงาน", 404);
  const { date, startTime, endTime } = req.body;
  const note = typeof req.body.note === "string" ? req.body.note.trim() : "";
  if (!isValidKey(date)) return bad(res, "วันที่ไม่ถูกต้อง");
  if (!TIME.test(startTime) || !TIME.test(endTime) || endTime <= startTime)
    return bad(res, "เวลาเริ่มต้องน้อยกว่าเวลาสิ้นสุด");
  if (note.length > 200) return bad(res, "หมายเหตุยาวเกินไป (ไม่เกิน 200 ตัวอักษร)");

  const [user, actor] = await Promise.all([
    User.findById(req.params.id).select("name"),
    User.findById(req.user.id).select("name"),
  ]);
  if (!user) return bad(res, "ไม่พบพนักงาน", 404);

  const ext = await WorkExtension.create({
    userId: user._id, userName: user.name, date, startTime, endTime, note,
    createdBy: req.user.id, createdByName: actor?.name,
  });
  res.status(201).json(extOut(ext));
}));

// ยกเลิกเวลาทำงานเพิ่ม (เก็บไว้พร้อมผู้ยกเลิกและเวลา ไม่ลบทิ้ง)
router.post("/extensions/:extId/void", wrap(async (req, res) => {
  if (!isId(req.params.extId)) return bad(res, "ไม่พบรายการ", 404);
  const actor = await User.findById(req.user.id).select("name");
  const ext = await WorkExtension.findOneAndUpdate(
    { _id: req.params.extId, status: "active" },
    { status: "void", voidedBy: req.user.id, voidedByName: actor?.name, voidedAt: new Date() },
    { new: true }
  );
  if (!ext) return bad(res, "ไม่พบรายการ หรือถูกยกเลิกไปแล้ว", 409);
  res.json({ ok: true });
}));

export default router;
