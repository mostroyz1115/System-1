import { REQUIRED_MIN } from "./week.js";

export const DAY_HOURS = REQUIRED_MIN / 60; // ลาเต็มวัน = 8 ชั่วโมง

const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const round2 = (n) => Math.round(n * 100) / 100;

// จำนวนชั่วโมงของการลา 1 วัน: ทั้งวัน = 8 ชม. / ลาเป็นช่วงเวลา = ผลต่างเวลา (ไม่เกิน 8 ชม./วัน)
export function leaveHours(l) {
  if (l.allDay !== false) return DAY_HOURS;
  const hours = (toMin(l.endTime) - toMin(l.startTime)) / 60;
  return round2(Math.min(DAY_HOURS, Math.max(0, hours)));
}
