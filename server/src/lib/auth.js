import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const ROLE_LEVEL = { pending: -1, employee: 0, admin: 1, manager: 2 };

// อ่านสิทธิ์ล่าสุดจากฐานข้อมูลทุกครั้ง เปลี่ยนสิทธิ์แล้วมีผลทันที ไม่ต้องรอล็อกอินใหม่

async function authenticate(req) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  const { id } = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(id).select("role");
  if (!user) throw new Error("user not found");
  return { id, role: user.role };
}


export async function requireAuth(req, res, next) {
  try {
    req.user = await authenticate(req);
    if (req.user.role === "pedding")
      return res.status(403).json({ message: "บัญชียังไม่ได้รับอนุมัติ", pending: true});
    next();
  } catch {
    res.status(401).json({ message: "กรุณาเข้าสู่ระบบอีกครั้ง" });
  }
}

// ล็อคอินแล้วก็พอ ไม่เช็กการอนุมัติ (ใช้กับ /auth/me เท่านั้น)
export async function requireAuthAny(req, res, next) {
  try {
    req.user = await authenticate(req);
    next();
  } catch {
    res.status(401).json({ message: "กรุณาเข้าสู่ระบบอีกครั้ง" });
  }
}


const atLeast = (role, message) => (req, res, next) =>
  ROLE_LEVEL[req.user?.role] >= ROLE_LEVEL[role]
    ? next()
    : res.status(403).json({ message });

// Admin และ Manager ผ่านได้
export const requireAdmin = atLeast("admin", "เฉพาะผู้ดูแลระบบเท่านั้น");
// เฉพาะ Manager
export const requireManager = atLeast("manager", "เฉพาะ Manager เท่านั้น");
