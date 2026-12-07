import mongoose from "mongoose";

// เวลาทำงานเพิ่มที่ Manager กำหนดให้พนักงานเฉพาะวัน (นอกเหนือจากตารางเวลาทำงานประจำสัปดาห์)
// ชั่วโมงที่ทำในช่วงนี้จะถูกนับเป็นค่าแรงด้วย ยกเลิกได้ (status = void) โดยเก็บผู้ยกเลิกและเวลาไว้
const workExtensionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    userName: String,
    date: { type: String, required: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm
    endTime: { type: String, required: true },
    note: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: String,
    status: { type: String, enum: ["active", "void"], default: "active" },
    voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    voidedByName: String,
    voidedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
workExtensionSchema.index({ userId: 1, date: 1, status: 1 });
workExtensionSchema.index({ date: 1, status: 1 });

export default mongoose.model("WorkExtension", workExtensionSchema);
