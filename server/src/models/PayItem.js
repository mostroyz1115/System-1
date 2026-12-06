import mongoose from "mongoose";

// ประเภทค่าที่ Manager กำหนดไว้ใช้เพิ่มให้พนักงาน เช่น ค่าคอมมิชชั่น โบนัส ค่าเดินทาง
// ไม่ลบจริง (ปิดใช้งานแทน) เพราะรายการเก่ายังอ้างถึง
const payItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60, unique: true },
    defaultAmount: { type: Number, min: 0, default: null }, // จำนวนเงินเริ่มต้น (ไม่บังคับ)
    active: { type: Boolean, default: true },
    createdByName: String,
  },
  { timestamps: true }
);

export default mongoose.model("PayItem", payItemSchema);
