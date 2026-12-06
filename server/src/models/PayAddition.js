import mongoose from "mongoose";

// 1 เอกสาร = การเพิ่มค่า 1 รายการให้พนักงาน 1 คน และเป็น Log ในตัว
// กดเพิ่มให้หลายคนพร้อมกันจะได้หลายเอกสาร ที่มี batchId เดียวกัน
// เพิ่มได้อย่างเดียว ไม่มีการแก้ไขจำนวนเงิน ถ้าผิดให้ยกเลิก (status = void) ซึ่งบันทึกผู้ยกเลิกและเวลาไว้
// ชื่อพนักงาน/ประเภท/ผู้ทำรายการ เก็บสำเนาไว้ในเอกสาร ให้ Log ยังอ่านได้แม้ข้อมูลต้นทางเปลี่ยนภายหลัง
const payAdditionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    userName: String,
    itemId: {
      type: mongoose.Schema.Types.ObjectId, ref: "PayItem",
      required: function () { return this.kind !== "deduction"; },
    },
    itemName: String,
    amount: { type: Number, required: true, min: 0 },
    kind: { type: String, enum: ["addition", "deduction"], default: "addition" },
    date: { type: String, required: true }, // วันที่มีผล YYYY-MM-DD ใช้ลงสรุปเงินเดือนของสัปดาห์นั้น
    note: { type: String, default: "" },
    batchId: { type: mongoose.Schema.Types.ObjectId },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: String,
    createdByEmail: String,
    status: { type: String, enum: ["active", "void"], default: "active" },
    voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    voidedByName: String,
    voidedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
payAdditionSchema.index({ date: 1, status: 1 });
payAdditionSchema.index({ userId: 1, createdAt: -1 });
payAdditionSchema.index({ createdAt: -1 });

export default mongoose.model("PayAddition", payAdditionSchema);
