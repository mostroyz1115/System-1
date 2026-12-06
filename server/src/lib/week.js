export const TZ = "Asia/Bangkok";
export const REQUIRED_MIN = 8 * 60; // เป้าชั่วโมงต่อวันที่ใช้แสดงผล (ไม่มีผลต่อการคิดเงิน)

// YYYY-MM-DD ตามเวลาไทย
export const dateKey = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

const utcOf = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

export const isValidKey = (k) =>
  typeof k === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(k) &&
  new Date(utcOf(k)).toISOString().slice(0, 10) === k;

// จันทร์ = 0 ... อาทิตย์ = 6
export const weekdayIndex = (key) => (new Date(utcOf(key)).getUTCDay() + 6) % 7;

// รายการวันที่ตั้งแต่ start ถึง end (รวมทั้งสองวัน)
export function rangeKeys(start, end) {
  const out = [];
  for (let t = utcOf(start); t <= utcOf(end); t += 86400000)
    out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

// วันจันทร์–อาทิตย์ ของสัปดาห์ที่ d อยู่
export function weekKeys(d = new Date()) {
  const today = dateKey(d);
  const monday = utcOf(today) - weekdayIndex(today) * 86400000;
  return Array.from({ length: 7 }, (_, i) =>
    new Date(monday + i * 86400000).toISOString().slice(0, 10)
  );
}

// ทุกวันของเดือน month = "YYYY-MM"
export function monthKeys(month) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return rangeKeys(`${month}-01`, `${month}-${String(last).padStart(2, "0")}`);
}

// สถานะของ 1 วัน (record = เอกสารเข้าออกงาน, l = เอกสารลา)
// ไม่มีการกำหนดว่าต้องมาทำงานกี่วัน: วันที่ไม่มีบันทึก = "absent" (แสดงว่า ไม่ได้ทำงาน) ไม่ถือเป็นความผิด
export function buildDay(date, record, l, now = new Date()) {
  const today = dateKey(now);
  const sessions = (record?.sessions ?? []).map((s) => ({
    clockIn: s.clockIn,
    clockOut: s.clockOut,
  }));
  const leave = l
    ? { type: l.type, allDay: l.allDay, startTime: l.startTime, endTime: l.endTime }
    : null;
  const isToday = date === today;
  const hasOpen = sessions.some((s) => !s.clockOut);

  // รวมเวลาทุกรอบ รอบที่ยังไม่ออกงานนับถึงตอนนี้ (เฉพาะวันนี้)
  let ms = 0;
  for (const s of sessions) {
    const end = s.clockOut ?? (isToday ? now : s.clockIn);
    ms += end - s.clockIn;
  }
  const worked = Math.max(0, Math.round(ms / 60000));

  let status;
  if (sessions.length) {
    if (hasOpen) status = isToday ? "working" : "forgot_out";
    else if (worked >= REQUIRED_MIN) status = "complete";
    else status = isToday ? "on_break" : "short";
  } else if (leave) status = "leave";
  else if (date > today) status = "upcoming";
  else if (isToday) status = "not_started";
  else status = "absent";

  return { date, status, workedMinutes: worked, sessions, leave };
}

const indexBy = (arr) => Object.fromEntries(arr.map((x) => [x.date, x]));

export function buildWeek(records, now = new Date(), leaves = []) {
  const byDate = indexBy(records);
  const leaveBy = indexBy(leaves);
  const days = weekKeys(now).map((date) => buildDay(date, byDate[date], leaveBy[date], now));

  return {
    days,
    summary: {
      workedMinutes: days.reduce((s, d) => s + d.workedMinutes, 0),
      workedDays: days.filter((d) => d.workedMinutes > 0).length,
      forgotOutDays: days.filter((d) => d.status === "forgot_out").length,
    },
  };
}

export function buildMonth(month, records, leaves = [], now = new Date()) {
  const byDate = indexBy(records);
  const leaveBy = indexBy(leaves);
  const days = monthKeys(month).map((date) => buildDay(date, byDate[date], leaveBy[date], now));

  const counts = { complete: 0, short: 0, forgot_out: 0, absent: 0, leave: 0 };
  for (const d of days) if (d.status in counts) counts[d.status]++;

  return {
    month,
    days,
    counts,
    workedMinutes: days.reduce((s, d) => s + d.workedMinutes, 0),
  };
}
