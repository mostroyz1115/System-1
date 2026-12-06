import mongoose from "mongoose";

// บันทึกการแก้ไขเงินเดือน (เพิ่มได้อย่างเดียว ไม่มี route แก้ไขหรือลบ)
// เก็บชื่อ/อีเมลไว้ในเอกสารเลย เพื่อให้ประวัติยังอ่านได้แม้ข้อมูลผู้ใช้เปลี่ยนภายหลัง
const salaryLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // พนักงานที่ถูกแก้ไข
    userName: String,
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // ผู้แก้ไข
    changedByName: String,
    changedByEmail: String,
    oldSalary: { type: Number, default: null },
    newSalary: { type: Number, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
salaryLogSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model("SalaryLog", salaryLogSchema);
