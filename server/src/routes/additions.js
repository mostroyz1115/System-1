import { Router } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import PayItem from "../models/PayItem.js";
import PayAddition from "../models/PayAddition.js";
import { dateKey, isValidKey } from "../lib/week.js";

// ติดตั้งใต้ /api/manager/pay จึงผ่าน requireAuth + requireManager ของ router แม่ (manager.js) แล้ว
const router = Router();

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const bad = (res, message, status = 400) => res.status(status).json({ message });
const isId = (v) => mongoose.isValidObjectId(v);
const round2 = (n) => Math.round(n * 100) / 100;

const MAX_AMOUNT = 10_000_000;
const MAX_USERS = 500;

// คืน undefined ถ้าไม่ถูกต้อง
function parseAmount(v) {
  if ((typeof v !== "number" && typeof v !== "string") || v === "") return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  const r = round2(n);
  return r > 0 && r <= MAX_AMOUNT ? r : undefined;
}
const parseDefault = (v) => (v === undefined || v === null || v === "" ? null : parseAmount(v));
const parseName = (v) => {
  const name = typeof v === "string" ? v.trim() : "";
  return name && name.length <= 60 ? name : undefined;
};

const itemOut = (i) => ({
  id: i.id, name: i.name, defaultAmount: i.defaultAmount ?? null, active: i.active,
});
const additionOut = (a) => ({
  id: a.id,
  createdAt: a.createdAt,
  userId: String(a.userId),
  userName: a.userName,
  itemId: a.itemId ? String(a.itemId) : null,
  itemName: a.itemName,
  amount: a.amount,
  kind: a.kind ?? "addition",
  date: a.date,
  note: a.note,
  batchId: a.batchId ? String(a.batchId) : null,
  createdByName: a.createdByName,
  createdByEmail: a.createdByEmail,
  status: a.status,
  voidedByName: a.voidedByName,
  voidedAt: a.voidedAt,
});

// ---------- ประเภทค่า ----------
router.get("/items", wrap(async (_req, res) => {
  const items = await PayItem.find().sort({ active: -1, name: 1 });
  res.json(items.map(itemOut));
}));

router.post("/items", wrap(async (req, res) => {
  const name = parseName(req.body.name);
  if (!name) return bad(res, "ชื่อประเภทต้องมี 1–60 ตัวอักษร");
  const def = parseDefault(req.body.defaultAmount);
  if (def === undefined) return bad(res, "จำนวนเงินเริ่มต้นไม่ถูกต้อง");

  const actor = await User.findById(req.user.id).select("name");
  try {
    const item = await PayItem.create({ name, defaultAmount: def, createdByName: actor?.name });
    res.status(201).json(itemOut(item));
  } catch (e) {
    if (e.code === 11000) return bad(res, "มีประเภทชื่อนี้อยู่แล้ว", 409);
    throw e;
  }
}));

router.put("/items/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "ไม่พบประเภท", 404);
  const update = {};
  if ("name" in req.body) {
    const name = parseName(req.body.name);
    if (!name) return bad(res, "ชื่อประเภทต้องมี 1–60 ตัวอักษร");
    update.name = name;
  }
  if ("defaultAmount" in req.body) {
    const def = parseDefault(req.body.defaultAmount);
    if (def === undefined) return bad(res, "จำนวนเงินเริ่มต้นไม่ถูกต้อง");
    update.defaultAmount = def;
  }
  if ("active" in req.body) {
    if (typeof req.body.active !== "boolean") return bad(res, "สถานะไม่ถูกต้อง");
    update.active = req.body.active;
  }
  if (!Object.keys(update).length) return bad(res, "ไม่มีข้อมูลที่จะแก้ไข");

  try {
    const item = await PayItem.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!item) return bad(res, "ไม่พบประเภท", 404);
    res.json(itemOut(item));
  } catch (e) {
    if (e.code === 11000) return bad(res, "มีประเภทชื่อนี้อยู่แล้ว", 409);
    throw e;
  }
}));

// ---------- เพิ่มค่าให้พนักงาน (ครั้งเดียว หลายคน) ----------
router.post("/additions", wrap(async (req, res) => {
  const { itemId, userIds } = req.body;
  const kind = req.body.kind === "deduction" ? "deduction" : "addition";
  const amount = parseAmount(req.body.amount);
  const date = req.body.date ?? dateKey();
  const note = typeof req.body.note === "string" ? req.body.note.trim() : "";

  // if (!isId(itemId)) return bad(res, "กรุณาเลือกประเภทค่า");
  if (amount === undefined) return bad(res, "จำนวนเงินไม่ถูกต้อง");
  if (!isValidKey(date)) return bad(res, "วันที่ไม่ถูกต้อง");
  if (note.length > 200) return bad(res, "หมายเหตุยาวเกินไป (ไม่เกิน 200 ตัวอักษร)");
  if (!Array.isArray(userIds) || !userIds.length) return bad(res, "กรุณาเลือกพนักงานอย่างน้อย 1 คน");

  const ids = [...new Set(userIds.map(String))];
  if (ids.length > MAX_USERS) return bad(res, `เลือกพนักงานได้ไม่เกิน ${MAX_USERS} คนต่อครั้ง`);
  if (!ids.every(isId)) return bad(res, "รหัสพนักงานไม่ถูกต้อง");

  // const item = await PayItem.findById(itemId);
  // if (!item) return bad(res, "ไม่พบประเภทค่า", 404);
  // if (!item.active) return bad(res, "ประเภทนี้ถูกปิดใช้งานอยู่", 409);

  let item = null;
  let itemName;
  if (kind === "deduction") {
    itemName = parseName(req.body.itemName);
    if (!itemName) return bad(res, "กรุณาระบุว่าหักค่าอะไร (1–60 ตัวอักษร)");
  } else {
    if (!isId(itemId)) return bad(res, "กรุณาเลือกประเภทค่า");
    item = await PayItem.findById(itemId);
    if (!item) return bad(res, "ไม่พบประเภทค่า", 404);
    if (!item.active) return bad(res, "ประเภทนี้ถูกปิดใช้งานอยู่", 409);
    itemName = item.name;
  }

  const [users, actor] = await Promise.all([
    User.find({ _id: { $in: ids } }).select("name"),
    User.findById(req.user.id).select("name email"),
  ]);
  if (users.length !== ids.length) return bad(res, "ไม่พบพนักงานบางคนที่เลือก", 404);

  const batchId = new mongoose.Types.ObjectId();
  const docs = await PayAddition.insertMany(
    users.map((u) => ({
      userId: u._id,
      userName: u.name,
      itemId: item?._id,
      itemName,
      amount,
      kind,
      date,
      note,
      batchId,
      createdBy: req.user.id,
      createdByName: actor?.name,
      createdByEmail: actor?.email,
    }))
  );
  res.status(201).json({
    created: docs.length,
    batchId: String(batchId),
    totalAmount: round2(amount * docs.length),
  });
}));

// ---------- Log ----------
router.get("/additions", wrap(async (req, res) => {
  const q = {};
  for (const key of ["userId", "itemId"]) {
    if (req.query[key]) {
      if (!isId(req.query[key])) return bad(res, "ตัวกรองไม่ถูกต้อง");
      q[key] = req.query[key];
    }
  }
  const rows = await PayAddition.find(q).sort({ createdAt: -1 }).limit(300);
  res.json(rows.map(additionOut));
}));

// ยกเลิกรายการที่เพิ่มผิด (เก็บไว้ใน Log พร้อมผู้ยกเลิกและเวลา ไม่ลบทิ้ง)
router.post("/additions/:id/void", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "ไม่พบรายการ", 404);
  const actor = await User.findById(req.user.id).select("name");
  const doc = await PayAddition.findOneAndUpdate(
    { _id: req.params.id, status: "active" },
    { status: "void", voidedBy: req.user.id, voidedByName: actor?.name, voidedAt: new Date() },
    { new: true }
  );
  if (!doc) return bad(res, "ไม่พบรายการ หรือถูกยกเลิกไปแล้ว", 409);
  res.json(additionOut(doc));
}));

export default router;
