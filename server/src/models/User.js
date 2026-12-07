import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    name: String,
    googleName: String,
    nameEdited: { type: Boolean, default: false },
    picture: String,
    // employee < admin < manager
    role: { type: String, enum: ["pending", "employee", "admin", "manager"], default: "pending" },
    // ตำแหน่งงาน (เช่น พนักงานขาย, ช่างเทคนิค) Manager เป็นผู้กำหนด
    position: { type: String, trim: true, maxlength: 100, default: "" },
    // เงินเดือน (บาท/เดือน) ข้อมูลอ่อนไหว: เปิดให้เฉพาะ Manager ผ่าน /api/manager เท่านั้น
    salary: { type: Number, min: 0, default: null },
    schedule: {
      type: [
        new mongoose.Schema(
          {
            day: { type: Number, min: 0, max: 6 }, // จันทร์ = 0 ... อาทิตย์ = 6 ตาม weekdayIndex
            start: String, // HH:mm
            end: String,   // HH:mm
          },
          { _id: false }
        ),
      ],
      default: undefined,
    },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
