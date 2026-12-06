import mongoose from "mongoose";

// 1 วัน = 1 เอกสาร (ลาหลายวันจะถูกแตกเป็นหลายเอกสาร) เพื่อนับคนลาต่อวันได้ง่าย
const leaveSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    allDay: { type: Boolean, default: true },
    startTime: String, // HH:mm (เมื่อ allDay = false)
    endTime: String,
    reason: String,
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "approved" },
  },
  { timestamps: true }
);
leaveSchema.index({ userId: 1, date: 1 }, { unique: true });
leaveSchema.index({ date: 1 });

export default mongoose.model("Leave", leaveSchema);
