import { Router } from "express";
import Leave from "../models/Leave.js";
import { requireAuth } from "../lib/auth.js";
import { TZ, dateKey, rangeKeys, isValidKey } from "../lib/week.js";
import { DAY_HOURS, leaveHours } from "../lib/leave.js";

export const MAX_LEAVE_PER_DAY = 2; // ลาพร้อมกันได้ไม่เกินกี่คนต่อวัน
const MAX_RANGE_DAYS = 31;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TYPES = ["annual", "sick", "personal"];

const router = Router();
router.use(requireAuth);

// ส่ง error ที่ไม่คาดคิดไปที่ error handler แทนที่จะทำให้ server หยุดทำงาน
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const bad = (res, message, status = 400) => res.status(status).json({ message });
const round2 = (n) => Math.round(n * 100) / 100;

const thDate = (key) =>
  new Date(key + "T12:00:00+07:00").toLocaleDateString("th-TH", {
    timeZone: TZ, day: "numeric", month: "short",
  });
// ดูการลาของทุกคนในช่วงวันที่ (ใช้แสดงบนปฏิทิน) เหตุผลการลาเห็นเฉพาะของตัวเอง
router.get("/", wrap(async (req, res) => {
  const { from, to } = req.query;
  if (!isValidKey(from) || !isValidKey(to) || from > to || rangeKeys(from, to).length > 62)
    return bad(res, "ช่วงวันที่ไม่ถูกต้อง");

  const leaves = await Leave.find({ date: { $gte: from, $lte: to } })
    .sort({ date: 1, _id: 1 })
    .populate("userId", "name");

  res.json({
    max: MAX_LEAVE_PER_DAY,
    dayHours: DAY_HOURS,
    leaves: leaves.map((l) => {
      const mine = String(l.userId?._id) === req.user.id;
      return {
        id: l.id,
        date: l.date,
        name: l.userId?.name ?? "ไม่ทราบชื่อ",
        mine,
        type: l.type,
        allDay: l.allDay,
        startTime: l.startTime,
        endTime: l.endTime,
        hours: leaveHours(l),
        reason: mine ? l.reason : undefined,
      };
    }),
  });
}));

router.post("/", wrap(async (req, res) => {
  const { startDate, endDate, type = "annual", reason = "" } = req.body;
  const allDay = req.body.allDay !== false;
  const { startTime, endTime } = req.body;
  const userId = req.user.id;

  if (!isValidKey(startDate) || !isValidKey(endDate) || startDate > endDate)
    return bad(res, "วันที่ไม่ถูกต้อง");
  if (startDate < dateKey()) return bad(res, "ลาย้อนหลังไม่ได้");
  if (!allDay && (!TIME.test(startTime) || !TIME.test(endTime) || endTime <= startTime))
    return bad(res, "เวลาเริ่มต้องน้อยกว่าเวลาสิ้นสุด");

  const dates = rangeKeys(startDate, endDate);
  if (dates.length > MAX_RANGE_DAYS) return bad(res, `ลาต่อเนื่องได้ไม่เกิน ${MAX_RANGE_DAYS} วันต่อครั้ง`);

  // 1) ลาซ้ำวันเดิมของตัวเอง
  const mine = await Leave.find({ userId, date: { $in: dates } });
  if (mine.length)
    return bad(res, `คุณลาในวันที่ ${mine.map((m) => thDate(m.date)).join(", ")} อยู่แล้ว`, 409);

  // 2) วันที่คนลาเต็มแล้ว
  const counts = await Leave.aggregate([
    { $match: { date: { $in: dates } } },
    { $group: { _id: "$date", n: { $sum: 1 } } },
  ]);
  const full = counts.filter((c) => c.n >= MAX_LEAVE_PER_DAY).map((c) => c._id).sort();
  if (full.length)
    return bad(res, `วันที่ ${full.map(thDate).join(", ")} มีคนลาครบ ${MAX_LEAVE_PER_DAY} คนแล้ว`, 409);

  // ชั่วโมงลาต่อวัน (ใช้แสดงผล ไม่มีโควตารายเดือน)
  const perDay = leaveHours({ allDay, startTime, endTime });

  // 3) บันทึก
  const startedAt = new Date();
  let docs;
  try {
    docs = await Leave.insertMany(
      dates.map((date) => ({
        userId, date, type, allDay, reason: reason.slice(0, 500),
        ...(allDay ? {} : { startTime, endTime }),
      }))
    );
  } catch (e) {
    await Leave.deleteMany({ userId, date: { $in: dates }, createdAt: { $gte: startedAt } });
    if (e.code === 11000) return bad(res, "คุณลาในวันดังกล่าวอยู่แล้ว", 409);
    throw e;
  }
  const rollback = () => Leave.deleteMany({ _id: { $in: docs.map((d) => d._id) } });

  // 4) ตรวจซ้ำกันกรณีมีคนกดพร้อมกัน: ใครได้ลำดับที่ 1..MAX ตามลำดับการบันทึกถึงจะได้ลา
  const lost = [];
  for (const doc of docs) {
    const winners = await Leave.find({ date: doc.date }).sort({ _id: 1 }).limit(MAX_LEAVE_PER_DAY).select("_id");
    if (!winners.some((w) => w._id.equals(doc._id))) lost.push(doc.date);
  }
  if (lost.length) {
    await rollback();
    return bad(res, `วันที่ ${lost.map(thDate).join(", ")} มีคนลาครบ ${MAX_LEAVE_PER_DAY} คนแล้ว`, 409);
  }

  res.status(201).json({ created: docs.length, hours: round2(perDay * docs.length) });
}));

// ยกเลิกการลาของตัวเอง (เฉพาะวันนี้และวันข้างหน้า)
router.delete("/:id", wrap(async (req, res) => {
  const leave = await Leave.findOne({ _id: req.params.id, userId: req.user.id }).catch(() => null);
  if (!leave) return bad(res, "ไม่พบรายการลา", 404);
  if (leave.date < dateKey()) return bad(res, "ยกเลิกการลาที่ผ่านมาแล้วไม่ได้");
  await leave.deleteOne();
  res.json({ ok: true });
}));

export default router;
