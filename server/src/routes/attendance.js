import { Router } from "express";
import Attendance from "../models/Attendance.js";
import Leave from "../models/Leave.js";
import { requireAuth } from "../lib/auth.js";
import User from "../models/User.js";
import PayAddition from "../models/PayAddition.js";
import WorkExtension from "../models/WorkExtension.js";
import { REQUIRED_MIN, dateKey, weekKeys, isValidKey, buildDay, buildWeek } from "../lib/week.js";
import { buildPayroll } from "../lib/payroll.js";
import { leaveHours } from "../lib/leave.js";

const router = Router();
router.use(requireAuth);

const todayState = (doc) => {
  const sessions = (doc?.sessions ?? []).map((s) => ({
    clockIn: s.clockIn,
    clockOut: s.clockOut,
  }));
  const open = sessions.find((s) => !s.clockOut);
  const closedMs = sessions
    .filter((s) => s.clockOut)
    .reduce((n, s) => n + (s.clockOut - s.clockIn), 0);
  const remainingMs = REQUIRED_MIN * 60000 - closedMs;
  return {
    serverTime: new Date(),
    requiredMinutes: REQUIRED_MIN,
    sessions,
    isWorking: !!open,
    // เวลาที่ออกงานรอบนี้แล้วจะครบ 8 ชม. (null ถ้าครบแล้ว)
    expectedOut:
      open && remainingMs > 0 ? new Date(open.clockIn.getTime() + remainingMs) : null,
  };
};

router.get("/today", async (req, res) => {
  const doc = await Attendance.findOne({ userId: req.user.id, date: dateKey() });
  res.json(todayState(doc));
});

// เข้างานได้เมื่อไม่มีรอบที่ค้างอยู่ (เริ่มรอบใหม่ได้กี่ครั้งก็ได้)
router.post("/clock-in", async (req, res) => {
  const now = new Date();
  try {
    const doc = await Attendance.findOneAndUpdate(
      {
        userId: req.user.id,
        date: dateKey(now),
        sessions: { $not: { $elemMatch: { clockOut: null } } },
      },
      { $push: { sessions: { clockIn: now } } }, // ใช้เวลาจากเซิร์ฟเวอร์เสมอ
      { new: true, upsert: true }
    );
    res.status(201).json(todayState(doc));
  } catch (e) {
    // มีรอบที่ยังไม่ออกงาน -> เงื่อนไขไม่ตรง -> upsert ชนกับเอกสารเดิม
    if (e.code === 11000)
      return res.status(409).json({ message: "ยังไม่ได้ออกงานจากรอบก่อนหน้า" });
    throw e;
  }
});

router.post("/clock-out", async (req, res) => {
  const doc = await Attendance.findOneAndUpdate(
    { userId: req.user.id, date: dateKey(), "sessions.clockOut": null },
    { $set: { "sessions.$.clockOut": new Date() } },
    { new: true }
  );
  if (!doc) return res.status(409).json({ message: "ยังไม่ได้เข้างาน" });
  res.json(todayState(doc));
});

router.get("/week", async (req, res) => {
  const date = { $in: weekKeys() };
  const [records, leaves] = await Promise.all([
    Attendance.find({ userId: req.user.id, date }),
    Leave.find({ userId: req.user.id, date }),
  ]);
  res.json(buildWeek(records, new Date(), leaves));
});

// สรุปรายสัปดาห์ของตัวเอง: ทำงานกี่ชั่วโมง ได้ค่าแรงเท่าไร ได้เงินเพิ่มอะไร (คิดจากชั่วโมงทำงานจริงอย่างเดียว)
// ?date=YYYY-MM-DD (วันใดก็ได้ในสัปดาห์ที่ต้องการ) ใช้ข้อมูลของผู้ที่ล็อกอินเท่านั้น ไม่รับรหัสพนักงานอื่น
router.get("/summary", async (req, res, next) => {
  try {
    const date = req.query.date || dateKey();
    if (!isValidKey(date)) return res.status(400).json({ message: "วันที่ไม่ถูกต้อง" });

    const now = new Date();
    const keys = weekKeys(new Date(`${date}T12:00:00+07:00`));
    const from = keys[0];
    const to = keys[6];
    const range = { $gte: from, $lte: to };
    const userId = req.user.id;

    const [me, records, leaves, additions, extensions] = await Promise.all([
      User.findById(userId),
      Attendance.find({ userId, date: range }),
      Leave.find({ userId, date: range, status: { $ne: "rejected" } }),
      PayAddition.find({ userId, date: range, status: "active" }).sort({ date: 1, createdAt: 1 }),
      WorkExtension.find({ userId, date: range, status: "active" }).sort({ date: 1, startTime: 1 }),
    ]);
    if (!me) return res.status(404).json({ message: "ไม่พบผู้ใช้" });

    // ใช้ฟังก์ชันเดียวกับหน้าสรุปเงินเดือนของ Manager ตัวเลขจึงตรงกัน
    const payroll = buildPayroll({ kind: "week", from, to, users: [me], records, leaves, additions, extensions, now });
    const row = payroll.rows[0];

    const recBy = Object.fromEntries(records.map((r) => [r.date, r]));
    const leaveBy = Object.fromEntries(leaves.map((l) => [l.date, l]));
    const days = keys.map((k) => ({
      ...buildDay(k, recBy[k], leaveBy[k], now),
      leaveHours: leaveBy[k] ? leaveHours(leaveBy[k]) : 0,
    }));

    res.json({
      period: payroll.period,
      days,
      pay: {
        hasRate: row.hourlyRate !== null,
        hourlyRate: row.hourlyRate,
        workedHours: row.workedHours,
        workedDays: row.workedDays,
        forgotOutDays: row.forgotOutDays,
        hasSchedule: row.hasSchedule,
        outsideHours: row.outsideHours,
        leaveHours: row.leaveHours,
        paidLeave: payroll.rule.paidLeave,
        payableHours: row.payableHours,
        hoursPay: row.hoursPay,
        additionsTotal: row.additions,
        deductionsTotal: row.deductions,
        net: row.net,
      },
      schedule: (me.schedule ?? []).map((e) => ({ day: e.day, start: e.start, end: e.end })),
      extensions: extensions.map((e) => ({
        id: e.id, date: e.date, startTime: e.startTime, endTime: e.endTime, note: e.note,
      })),
      additions: additions.map((a) => ({
        id: a.id, itemName: a.itemName, amount: a.amount,
        kind: a.kind ?? "addition",
        date: a.date, note: a.note,
      })),
    });
  } catch (e) {
    next(e);
  }
});

export default router;
