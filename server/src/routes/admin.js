import { Router } from "express";
import User from "../models/User.js";
import Attendance from "../models/Attendance.js";
import Leave from "../models/Leave.js";
import { requireAuth, requireAdmin } from "../lib/auth.js";
import { weekKeys, buildWeek } from "../lib/week.js";

const router = Router();
router.use(requireAuth, requireAdmin);

// สรุปทั้งสัปดาห์ของพนักงานทุกคน
router.get("/week", async (_req, res) => {
  const date = { $in: weekKeys() };
  const [users, records, leaves] = await Promise.all([
    User.find().sort({ name: 1 }),
    Attendance.find({ date }),
    Leave.find({ date }),
  ]);
  const rows = users.map((u) => {
    const mine = records.filter((r) => r.userId.equals(u._id));
    const myLeaves = leaves.filter((l) => l.userId.equals(u._id));
    return {
      id: u.id, name: u.name, email: u.email, picture: u.picture,
      ...buildWeek(mine, new Date(), myLeaves),
    };
  });
  res.json(rows);
});

export default router;
