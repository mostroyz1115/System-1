import { weekdayIndex } from "./week.js";

export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// ตรวจตารางเวลาทำงานประจำสัปดาห์ [{ day: 0..6 (จันทร์=0), start: "HH:mm", end: "HH:mm" }]
// คืน undefined ถ้าไม่ถูกต้อง  (อาร์เรย์ว่าง = ไม่กำหนดตาราง)
export function parseSchedule(raw) {
  if (!Array.isArray(raw) || raw.length > 7) return undefined;
  const seen = new Set();
  const out = [];
  for (const e of raw) {
    if (!e || !Number.isInteger(e.day) || e.day < 0 || e.day > 6 || seen.has(e.day)) return undefined;
    if (!TIME.test(e.start) || !TIME.test(e.end) || e.end <= e.start) return undefined;
    seen.add(e.day);
    out.push({ day: e.day, start: e.start, end: e.end });
  }
  return out.sort((a, b) => a.day - b.day);
}

// หน้าต่างเวลาที่นับเป็นค่าแรงของวัน date เป็น [[startMs, endMs], ...] (รวมช่วงที่ทับกันแล้ว)
//  - ไม่ได้กำหนดตาราง (schedule ว่าง) -> null = ไม่จำกัด นับทุกชั่วโมงที่ทำจริง
//  - กำหนดตารางแล้ว -> เฉพาะช่วงของวันนั้นในตาราง + เวลาเพิ่มที่ Manager กำหนด (วันที่ไม่มีในตารางจึงไม่นับ ยกเว้นมีเวลาเพิ่ม)
export function paidWindows(date, schedule, extensions = []) {
  if (!schedule?.length) return null;
  const at = (hhmm) => new Date(`${date}T${hhmm}:00+07:00`).getTime();
  const wins = [];
  const entry = schedule.find((s) => s.day === weekdayIndex(date));
  if (entry) wins.push([at(entry.start), at(entry.end)]);
  for (const e of extensions) wins.push([at(e.startTime), at(e.endTime)]);

  wins.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const w of wins) {
    const last = merged[merged.length - 1];
    if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]);
    else merged.push([...w]);
  }
  return merged;
}

// แยกเวลาทำงานของวันเป็น เวลาที่ทำจริงทั้งหมด กับเวลาที่อยู่ในหน้าต่างที่นับเงิน (หน่วยมิลลิวินาที)
// รอบที่ยังไม่ออกงาน: วันนี้นับถึงตอนนี้ วันก่อนหน้า (ลืมออกงาน) ไม่นับ
export function splitWorked(sessions, windows, now, isToday) {
  let workedMs = 0;
  let paidMs = 0;
  for (const s of sessions) {
    const start = new Date(s.clockIn).getTime();
    const end = s.clockOut ? new Date(s.clockOut).getTime() : isToday ? now.getTime() : start;
    if (end <= start) continue;
    workedMs += end - start;
    if (windows === null) paidMs += end - start;
    else
      for (const [a, b] of windows) {
        const lo = Math.max(a, start);
        const hi = Math.min(b, end);
        if (hi > lo) paidMs += hi - lo;
      }
  }
  return { workedMs, paidMs };
}
