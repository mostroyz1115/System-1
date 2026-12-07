import { Router } from "express";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";
import { requireAuthAny } from "../lib/auth.js";

const router = Router();
const google = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const emails = (v) =>
  (v || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

const publicUser = (u) => ({
  name: u.name, email: u.email, picture: u.picture, role: u.role,
});

router.post("/google", async (req, res) => {
  try {
    const ticket = await google.verifyIdToken({
      idToken: req.body.credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const p = ticket.getPayload();

    const domain = process.env.ALLOWED_DOMAIN;
    if (domain && p.hd !== domain)
      return res.status(403).json({ message: `ใช้ได้เฉพาะอีเมล @${domain}` });

    const email = p.email.toLowerCase();
    const isManager = emails(process.env.MANAGER_EMAILS).includes(email);

    // สิทธิ์เก็บในฐานข้อมูล: Manager กำหนดจาก MANAGER_EMAILS เท่านั้น
    // ส่วน ADMIN_EMAILS ใช้ตั้งสิทธิ์เริ่มต้นตอนมีบัญชีครั้งแรก หลังจากนั้น Manager เป็นคนปรับ
    let user = await User.findOne({ googleId: p.sub });
    if (user) {
      user.set({ email: p.email, name: p.name, picture: p.picture });
      if (!user.nameEdited) user.name = p.name;
      if (isManager) user.role = "manager";
      await user.save();
    } else {
      user = await User.create({
        googleId: p.sub, email: p.email, name: p.name, picture: p.picture,
        role: isManager ? "manager" : emails(process.env.ADMIN_EMAILS).includes(email) ? "admin" : "pending",
      });
    }

    const token = jwt.sign(
      { id: user.id },
      process.env.JWT_SECRET,
      { expiresIn: "16h" });
    res.json({ token, user: publicUser(user) });
  } catch {
    res.status(401).json({ message: "เข้าสู่ระบบด้วย Google ไม่สำเร็จ" });
  }
});

// ให้หน้าเว็บอัปเดตสิทธิ์ล่าสุดของผู้ใช้
router.get("/me", requireAuthAny, async (req, res) => {
  const user = await User.findById(req.user.id);
  res.json({ user: publicUser(user) });
});

export default router;
