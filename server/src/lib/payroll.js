import { dateKey, rangeKeys, buildDay } from "./week.js";
import { payInfo } from "./pay.js";
import { leaveHours } from "./leave.js";
import { paidWindows, splitWorked } from "./schedule.js";

// ชั่วโมงลานับเป็นชั่วโมงที่ได้รับค่าจ้างหรือไม่ (false = คิดเงินจากชั่วโมงที่นับเงินอย่างเดียว)
export const PAID_LEAVE = false;

const HOUR_MS = 3600000;
const round2 = (n) => Math.round(n * 100) / 100;
const toHours = (ms) => round2(ms / HOUR_MS);

// ---------- ตัวช่วยจัดกลุ่มข้อมูล ----------

// userId -> { วันที่: เอกสาร }  (1 คนมีได้ 1 เอกสารต่อวัน)
function indexByUserDate(docs) {
  const m = new Map();
  for (const d of docs) {
    const id = String(d.userId);
    if (!m.has(id)) m.set(id, {});
    m.get(id)[d.date] = d;
  }
  return m;
}

// userId -> { วันที่: [เอกสาร, ...] }  (1 คนมีได้หลายเอกสารต่อวัน)
function groupByUserDate(docs) {
  const m = new Map();
  for (const d of docs) {
    const id = String(d.userId);
    if (!m.has(id)) m.set(id, {});
    (m.get(id)[d.date] ??= []).push(d);
  }
  return m;
}

// userId -> ผลรวมจำนวนเงิน
function totalByUser(docs) {
  const m = new Map();
  for (const d of docs) {
    const id = String(d.userId);
    m.set(id, (m.get(id) ?? 0) + d.amount);
  }
  return m;
}

// ---------- สรุปชั่วโมงของพนักงาน 1 คน ----------
function summarizeHours(user, { keys, today, now, records, leaves, extensions }) {
  let workedMs = 0;
  let paidMs = 0;
  let leaveH = 0;
  let workedDays = 0;
  let forgotOutDays = 0;

  for (const k of keys) {
    const day = buildDay(k, records[k], leaves[k], now);
    const windows = paidWindows(k, user.schedule, extensions[k] ?? []);
    const split = splitWorked(day.sessions, windows, now, k === today);

    workedMs += split.workedMs;
    paidMs += split.paidMs;
    if (day.workedMinutes > 0) workedDays++;
    if (day.status === "forgot_out") forgotOutDays++;
    if (leaves[k]) leaveH += leaveHours(leaves[k]);
  }
  return { workedMs, paidMs, leaveH, workedDays, forgotOutDays };
}

/**
 * สรุปค่าแรงของพนักงานทุกคนในช่วง from..to (YYYY-MM-DD)
 *  - ค่าแรง = ชั่วโมงที่นับเงิน x ค่าจ้างรายชั่วโมง
 *  - ไม่มีตารางเวลา: นับทุกชั่วโมงที่ทำจริง
 *  - มีตารางเวลา: นับเฉพาะช่วงในตารางของวันนั้น + เวลาทำงานเพิ่มที่ Manager กำหนด
 *    ชั่วโมงที่ทำนอกช่วงนี้แสดงเป็น outsideHours (ไม่คิดเงิน)
 *  - นับชั่วโมงถึงปัจจุบัน วันที่ลืมกดออกงานไม่นับชั่วโมงของรอบนั้น
 *  - เงินเพิ่ม/เงินหัก = รายการ kind "addition"/"deduction" ที่วันที่มีผลอยู่ในช่วงนี้ (ไม่นับที่ยกเลิก)
 *  - สุทธิ = ค่าแรง + เงินเพิ่ม - เงินหัก
 */
export function buildPayroll({
  kind, from, to, users, records, leaves,
  additions = [], extensions = [], now = new Date(),
}) {
  const today = dateKey(now);
  const keys = rangeKeys(from, to).filter((k) => k <= today);

  const recBy = indexByUserDate(records);
  const leaveBy = indexByUserDate(leaves);
  const extBy = groupByUserDate(extensions);
  const addBy = totalByUser(additions.filter((a) => a.kind !== "deduction"));
  const dedBy = totalByUser(additions.filter((a) => a.kind === "deduction"));

  const rows = users.map((u) => {
    const id = String(u.id);
    const h = summarizeHours(u, {
      keys, today, now,
      records: recBy.get(id) ?? {},
      leaves: leaveBy.get(id) ?? {},
      extensions: extBy.get(id) ?? {},
    });

    const workedHours = toHours(h.workedMs);
    const paidHours = Math.min(workedHours, toHours(h.paidMs));
    const leaveHoursTotal = round2(h.leaveH);
    const payableHours = round2(paidHours + (PAID_LEAVE ? leaveHoursTotal : 0));
    const additionsTotal = round2(addBy.get(id) ?? 0);
    const deductionsTotal = round2(dedBy.get(id) ?? 0);
    const rate = payInfo(u.salary ?? null).hourlyRate;

    let hoursPay = null;
    let net = null;
    if (rate !== null) {
      hoursPay = round2(rate * payableHours);
      net = round2(hoursPay + additionsTotal - deductionsTotal);
    } else if (additionsTotal > 0 || deductionsTotal > 0) {
      net = round2(additionsTotal - deductionsTotal); // ยังไม่กำหนดค่าจ้าง
    }

    return {
      id, name: u.name, email: u.email, picture: u.picture,
      hourlyRate: rate,
      workedHours, workedDays: h.workedDays, forgotOutDays: h.forgotOutDays,
      leaveHours: leaveHoursTotal,
      hasSchedule: !!u.schedule?.length,
      outsideHours: round2(workedHours - paidHours),
      payableHours, hoursPay,
      additions: additionsTotal, deductions: deductionsTotal, net,
    };
  });

  const sum = (key) => round2(rows.reduce((s, r) => s + (r[key] ?? 0), 0));

  return {
    period: { kind, from, to, today, complete: to < today },
    rule: { paidLeave: PAID_LEAVE },
    rows,
    totals: {
      workedHours: sum("workedHours"),
      payableHours: sum("payableHours"),
      outsideHours: sum("outsideHours"),
      hoursPay: sum("hoursPay"),
      additions: sum("additions"),
      deductions: sum("deductions"),
      net: sum("net"),
      withoutRate: rows.filter((r) => r.hourlyRate === null).length,
    },
  };
}