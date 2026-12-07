const pad = (n) => String(n).padStart(2, "0");

export const num = (n) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const baht = (n) => `${num(n)} บาท`;

export const todayKey = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());

export const fmtStamp = (d) =>
  new Date(d).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });

export const fmtDate = (key) =>
  new Date(key + "T12:00:00+07:00").toLocaleDateString("th-TH", {
    timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric",
  });

export const DAY_NAMES = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"];
const DAY_SHORT = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];

// สรุปตารางเวลาทำงานเป็นข้อความสั้น เช่น "จ.–ศ. 09:00–18:00 · ส. 10:00–14:00" (ว่าง = null)
export function summarizeSchedule(schedule) {
  if (!schedule?.length) return null;
  const segs = [];
  for (const e of schedule) {
    const last = segs[segs.length - 1];
    if (last && last.start === e.start && last.end === e.end && last.to === e.day - 1) last.to = e.day;
    else segs.push({ from: e.day, to: e.day, start: e.start, end: e.end });
  }
  return segs
    .map((s) => `${s.from === s.to ? DAY_SHORT[s.from] : `${DAY_SHORT[s.from]}–${DAY_SHORT[s.to]}`} ${s.start}–${s.end}`)
    .join(" · ");
}
