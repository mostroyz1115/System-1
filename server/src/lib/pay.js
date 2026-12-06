import { REQUIRED_MIN } from "./week.js";

// เงินเดือน ÷ 30 วัน ÷ ชั่วโมงทำงานต่อวัน (สูตรค่าจ้างรายชั่วโมงตามแบบที่ใช้กันทั่วไปในไทย)
export const PAY_DAYS_PER_MONTH = 30;
const HOURS_PER_DAY = REQUIRED_MIN / 60;

const round2 = (n) => Math.round(n * 100) / 100;

// ระบบเก็บเป็นเงินเดือนรายเดือน (salary) แล้วคำนวณค่าอื่นจากค่านั้น
export function payInfo(salary) {
  const s = salary ?? null;
  return {
    salary: s,
    hourlyRate: s === null ? null : round2(s / PAY_DAYS_PER_MONTH / HOURS_PER_DAY),
    weeklyPay: s === null ? null : round2((s * 7) / PAY_DAYS_PER_MONTH),
    monthlyPay: s,
    daysPerMonth: PAY_DAYS_PER_MONTH,
    hoursPerDay: HOURS_PER_DAY,
  };
}

// คืน undefined ถ้าไม่ถูกต้อง, null ถ้าต้องการล้างค่า
export function parseSalary(v) {
  if (v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return undefined;
  return round2(n);
}

// รับค่าจ้างรายชั่วโมง แล้วแปลงเป็นเงินเดือนรายเดือน = ชม.ละ x ชม./วัน x 30 วัน
// คืน undefined ถ้าไม่ถูกต้อง, null ถ้าต้องการล้างค่า
export function salaryFromHourly(v) {
  if (v === null || v === "") return null;
  const h = Number(v);
  if (!Number.isFinite(h) || h < 0) return undefined;
  return parseSalary(round2(round2(h) * HOURS_PER_DAY * PAY_DAYS_PER_MONTH));
}

// รับเงินรายสัปดาห์ แล้วแปลงเป็นเงินเดือนรายเดือน = รายสัปดาห์ x 30 / 7
// คืน undefined ถ้าไม่ถูกต้อง, null ถ้าต้องการล้างค่า
export function salaryFromWeekly(v) {
  if (v === null || v === "") return null;
  const w = Number(v);
  if (!Number.isFinite(w) || w < 0) return undefined;
  return parseSalary(round2((round2(w) * PAY_DAYS_PER_MONTH) / 7));
}


