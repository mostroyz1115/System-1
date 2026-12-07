import { Router } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Attendance from "../models/Attendance.js";
import Leave from "../models/Leave.js";
import SalaryLog from "../models/SalaryLog.js";
import PayAddition from "../models/PayAddition.js";
import additionsRoutes from "./additions.js";
import staffRoutes from "./staff.js";
import WorkExtension from "../models/WorkExtension.js";
import { requireAuth, requireManager } from "../lib/auth.js";
import { dateKey, monthKeys, weekKeys, isValidKey, buildMonth } from "../lib/week.js";
import { buildPayroll } from "../lib/payroll.js";
import { payInfo, salaryFromHourly, salaryFromWeekly } from "../lib/pay.js";

const router = Router();
router.use(requireAuth, requireManager);

// ค่าคอม/เงินเพิ่มให้พนักงาน: /api/manager/pay/...
router.use("/pay", additionsRoutes);
router.use("/staff", staffRoutes);

const ASSIGNABLE = ["pending", "employee", "admin"];
// ส่ง error ที่ไม่คาดคิดไปที่ error handler แทนที่จะทำให้ server หยุดทำงาน
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const notFound = (res) => res.status(404).json({ message: "ไม่พบพนักงาน" });

router.get("/users", wrap(async (_req, res) => {
  const users = await User.find().sort({ name: 1 });
  res.json(
    users.map((u) => ({ id: u.id, name: u.name, email: u.email, picture: u.picture, role: u.role }))
  );
}));

// กำหนดสิทธิ์พนักงาน: employee หรือ admin
router.patch("/users/:id/role", wrap(async (req, res) => {
  const { role } = req.body;
  if (!ASSIGNABLE.includes(role))
    return res.status(400).json({ message: "สิทธิ์ไม่ถูกต้อง" });
  if (req.params.id === req.user.id)
    return res.status(400).json({ message: "เปลี่ยนสิทธิ์ของตัวเองไม่ได้" });
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

  const target = await User.findById(req.params.id);
  if (!target) return notFound(res);
  if (target.role === "manager")
    return res.status(400).json({ message: "เปลี่ยนสิทธิ์ของ Manager ไม่ได้" });

  target.role = role;
  await target.save();
  res.json({ id: target.id, role: target.role });
}));

// กำหนดค่าจ้างรายชั่วโมง (ส่ง null เพื่อล้างค่า) ระบบแปลงเป็นเงินเดือนรายเดือนแล้วเก็บ
// บันทึกประวัติทุกครั้งที่ค่าเปลี่ยน
router.put("/users/:id/salary", wrap(async (req, res) => {
  // รับได้ทั้งค่าจ้างรายชั่วโมง (hourlyRate) หรือเงินรายสัปดาห์ (weeklyPay)
  const salary = "weeklyPay" in req.body
    ? salaryFromWeekly(req.body.weeklyPay)
    : salaryFromHourly(req.body.hourlyRate);
  if (salary === undefined)
    return res.status(400).json({ message: "ค่าจ้างไม่ถูกต้อง" });
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

  // new: false -> ได้ค่าเดิมก่อนแก้ไขแบบแม่นยำ
  const before = await User.findByIdAndUpdate(req.params.id, { salary }, { new: false });
  if (!before) return notFound(res);

  const oldSalary = before.salary ?? null;
  const changed = oldSalary !== salary;
  if (changed) {
    const actor = await User.findById(req.user.id).select("name email");
    try {
      await SalaryLog.create({
        userId: before._id,
        userName: before.name,
        changedBy: req.user.id,
        changedByName: actor?.name,
        changedByEmail: actor?.email,
        oldSalary,
        newSalary: salary,
      });
    } catch (e) {
      // บันทึกประวัติไม่ได้ -> ย้อนค่าเงินเดือนกลับ จะไม่มีการแก้ไขที่ไม่มีบันทึก
      await User.updateOne({ _id: before._id }, { salary: oldSalary });
      throw e;
    }
  }
  res.json({ ...payInfo(salary), changed });
}));

// Log การแก้ไขเงินเดือนของพนักงานทุกคน (ใหม่สุดก่อน) Manager ทุกคนดูได้
router.get("/salary-log", wrap(async (_req, res) => {
  const logs = await SalaryLog.find().sort({ createdAt: -1 }).limit(300);
  res.json(
    logs.map((l) => ({
      id: l.id,
      createdAt: l.createdAt,
      userId: String(l.userId),
      userName: l.userName,
      changedByName: l.changedByName,
      changedByEmail: l.changedByEmail,
      oldSalary: l.oldSalary ?? null,
      newSalary: l.newSalary ?? null,
      oldHourlyRate: payInfo(l.oldSalary).hourlyRate,
      newHourlyRate: payInfo(l.newSalary).hourlyRate,
    }))
  );
}));

// รายชื่อพนักงานพร้อมตำแหน่งและค่าจ้าง (หน้ากำหนดเงินเดือน)
router.get("/compensation", wrap(async (_req, res) => {
  const users = await User.find().sort({ name: 1 });
  const { daysPerMonth, hoursPerDay } = payInfo(null);
  res.json({
    rule: { daysPerMonth, hoursPerDay },
    rows: users.map((u) => {
      const p = payInfo(u.salary);
      return {
        id: u.id, name: u.name, email: u.email, picture: u.picture,
        position: u.position ?? "",
        hourlyRate: p.hourlyRate, weeklyPay: p.weeklyPay,
      };
    }),
  });
}));

// กำหนดตำแหน่งงาน (ส่งค่าว่างเพื่อล้าง)
router.put("/users/:id/position", wrap(async (req, res) => {
  const raw = req.body.position ?? "";
  if (typeof raw !== "string") return res.status(400).json({ message: "ตำแหน่งไม่ถูกต้อง" });
  const position = raw.trim();
  if (position.length > 100)
    return res.status(400).json({ message: "ตำแหน่งยาวเกินไป (ไม่เกิน 100 ตัวอักษร)" });
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

  const user = await User.findByIdAndUpdate(req.params.id, { position }, { new: true });
  if (!user) return notFound(res);
  res.json({ position: user.position });
}));

// สรุปเงินเดือนพนักงานทุกคน: ?period=month&month=YYYY-MM หรือ ?period=week&date=YYYY-MM-DD
router.get("/payroll", wrap(async (req, res) => {
  const kind = req.query.period === "week" ? "week" : "month";
  let from, to;
  if (kind === "month") {
    const month = req.query.month || dateKey().slice(0, 7);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
      return res.status(400).json({ message: "เดือนไม่ถูกต้อง" });
    const keys = monthKeys(month);
    from = keys[0];
    to = keys[keys.length - 1];
  } else {
    const date = req.query.date || dateKey();
    if (!isValidKey(date)) return res.status(400).json({ message: "วันที่ไม่ถูกต้อง" });
    const keys = weekKeys(new Date(`${date}T12:00:00+07:00`));
    from = keys[0];
    to = keys[6];
  }

  const range = { $gte: from, $lte: to };
  const [users, records, leaves, additions, extensions] = await Promise.all([
    User.find().sort({ name: 1 }),
    Attendance.find({ date: range }),
    Leave.find({ date: range, status: { $ne: "rejected" } }),
    PayAddition.find({ date: range, status: "active" }),
    WorkExtension.find({ date: range, status: "active" }),
  ]);
  res.json(buildPayroll({ kind, from, to, users, records, leaves, additions, extensions }));
}));

// สถานะรายวันของพนักงาน 1 คน ทั้งเดือน (?month=YYYY-MM) พร้อมเงินเดือน
router.get("/users/:id/month", wrap(async (req, res) => {
  const month = req.query.month || dateKey().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    return res.status(400).json({ message: "เดือนไม่ถูกต้อง" });
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

  const user = await User.findById(req.params.id);
  if (!user) return notFound(res);

  const date = { $in: monthKeys(month) };
  const [records, leaves] = await Promise.all([
    Attendance.find({ userId: user._id, date }),
    Leave.find({ userId: user._id, date }),
  ]);
  res.json({
    user: { id: user.id, name: user.name, email: user.email, picture: user.picture },
    ...buildMonth(month, records, leaves),
  });
}));

export default router;
