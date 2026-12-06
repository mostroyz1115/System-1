import { dateKey, rangeKeys, buildDay } from "./week.js";
import { payInfo } from "./pay.js";
import { leaveHours } from "./leave.js";

// ชั่วโมงลานับเป็นชั่วโมงที่ได้รับค่าจ้างหรือไม่ (false = คิดเงินจากชั่วโมงที่ทำงานจริงอย่างเดียว)
export const PAID_LEAVE = false;

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * สรุปค่าแรงของพนักงานทุกคนในช่วง from..to (YYYY-MM-DD) คิดจาก "ชั่วโมงที่ทำงานจริง" อย่างเดียว
 *  - ค่าแรง = ชั่วโมงทำงาน x ค่าจ้างรายชั่วโมง (ไม่มีการกำหนดจำนวนวันทำงาน ไม่มีการหักเพราะขาดวัน)
 *  - นับชั่วโมงถึงปัจจุบัน (รอบที่ยังไม่ออกงานของวันนี้นับถึงตอนนี้)
 *  - วันที่ลืมกดออกงาน ชั่วโมงของรอบนั้นไม่ถูกนับ
 *  - เงินเพิ่ม = ค่าคอม/ค่าอื่นๆ ที่ Manager เพิ่มให้ โดยวันที่มีผลอยู่ในช่วงนี้ (ไม่นับที่ยกเลิก)
 *  - สุทธิ = ค่าแรง + เงินเพิ่ม
 */
export function buildPayroll({ kind, from, to, users, records, leaves, additions = [], now = new Date() }) {
  const today = dateKey(now);
  const keys = rangeKeys(from, to).filter((k) => k <= today);

  const group = (arr) => {
    const m = new Map();
    for (const x of arr) {
      const id = String(x.userId);
      if (!m.has(id)) m.set(id, {});
      m.get(id)[x.date] = x;
    }
    return m;
  };
  const recBy = group(records);
  const leaveBy = group(leaves);

  const addBy = new Map();
  const dedBy = new Map();
  for (const a of additions) {
    const id = String(a.userId);
    const target = a.kind === "deduction" ? dedBy : addBy;
    target.set(id, (target.get(id) ?? 0) + a.amount);
  }

  const rows = users.map((u) => {
    const rec = recBy.get(String(u.id)) ?? {};
    const lv = leaveBy.get(String(u.id)) ?? {};

    let workedMin = 0;
    let leaveH = 0;
    let workedDays = 0;
    let forgotOutDays = 0;
    for (const k of keys) {
      const day = buildDay(k, rec[k], lv[k], now);
      workedMin += day.workedMinutes;
      if (day.workedMinutes > 0) workedDays++;
      if (day.status === "forgot_out") forgotOutDays++;
      if (lv[k]) leaveH += leaveHours(lv[k]);
    }

    const workedHours = round2(workedMin / 60);
    const leaveHoursTotal = round2(leaveH);
    const payableHours = round2(workedHours + (PAID_LEAVE ? leaveHoursTotal : 0));
    const additionsTotal = round2(addBy.get(String(u.id)) ?? 0);
    const deductionsTotal = round2(dedBy.get(String(u.id)) ?? 0);
    const rate = payInfo(u.salary ?? null).hourlyRate;

    const row = {
      id: String(u.id), name: u.name, email: u.email, picture: u.picture,
      hourlyRate: rate, workedHours, workedDays, leaveHours: leaveHoursTotal, forgotOutDays,
      payableHours, hoursPay: null,
      additions: additionsTotal, deductions: deductionsTotal, net: null,
    };
    if (rate !== null) {
      row.hoursPay = round2(rate * payableHours);
      row.net = round2(row.hoursPay + additionsTotal - deductionsTotal);
    } else if (additionsTotal > 0 || deductionsTotal > 0) {
      row.net = round2(additionsTotal - deductionsTotal);
    }
    return row;
  });

  const sum = (key) => round2(rows.reduce((s, r) => s + (r[key] ?? 0), 0));

  return {
    period: { kind, from, to, today, complete: to < today },
    rule: { paidLeave: PAID_LEAVE },
    rows,
    totals: {
      workedHours: sum("workedHours"),
      hoursPay: sum("hoursPay"),
      additions: sum("additions"),
      deductions: sum("deductions"),
      net: sum("net"),
      net: sum("net"),
      withoutRate: rows.filter((r) => r.hourlyRate === null).length,
    },
  };
}
