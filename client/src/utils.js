const TZ = "Asia/Bangkok";

export const fmtTime = (d, seconds = false) =>
  new Date(d).toLocaleTimeString("th-TH", {
    timeZone: TZ, hour12: false, hour: "2-digit", minute: "2-digit",
    ...(seconds && { second: "2-digit" }),
  });

export const fmtDateLong = (d) =>
  new Date(d).toLocaleDateString("th-TH", {
    timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

export const fmtDay = (key) =>
  new Date(key + "T12:00:00+07:00").toLocaleDateString("th-TH", {
    timeZone: TZ, weekday: "short", day: "numeric", month: "short",
  });

export const fmtDuration = (min) => {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  return h ? `${h} ชม. ${m % 60} นาที` : `${m} นาที`;
};

export const STATUS = {
  complete: { label: "ครบ 8 ชม.", color: "bg-teal" },
  working: { label: "กำลังทำงาน", color: "bg-emerald-600" },
  on_break: { label: "พัก", color: "bg-amber" },
  leave: { label: "ลางาน", color: "bg-zinc-950" },
  short: { label: "ไม่ครบ 8 ชม.", color: "bg-rust" },
  forgot_out: { label: "ลืมออกงาน", color: "bg-rust" },
  absent: { label: "ไม่มีบันทึก", color: "bg-rust" },
  not_started: { label: "ยังไม่เข้างาน", color: "bg-ink/30" },
  upcoming: { label: "ยังไม่ถึง", color: "bg-ink/15" },
  off: { label: "วันหยุด", color: "bg-ink/15" },
};