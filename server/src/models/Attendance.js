import mongoose from "mongoose";

// 1 คน = 1 เอกสารต่อวัน (date เป็น YYYY-MM-DD ตามเวลาไทย)
// ภายในวันเดียวกันมีได้หลายรอบ เก็บเป็น sessions แยกกัน
const sessionSchema = new mongoose.Schema(
  {
    clockIn: { type: Date, required: true },
    clockOut: { type: Date, default: null },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true },
    sessions: { type: [sessionSchema], default: [] },
  },
  { timestamps: true }
);
attendanceSchema.index({ userId: 1, date: 1 }, { unique: true });

export default mongoose.model("Attendance", attendanceSchema);
