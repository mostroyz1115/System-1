import { useEffect, useMemo, useState } from "react";
import { api } from "./api.js";

const baht = (n) =>
  `${n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท`;
const money = (n) => (n === null || n === undefined ? "ยังไม่กำหนด" : baht(n));
// แสดงค่าจ้างรายชั่วโมงเป็นหลัก และเงินเดือนรายเดือนเป็นบรรทัดรอง
const Amount = ({ hourly, monthly, strong }) =>
  hourly === null || hourly === undefined ? (
    <span>ยังไม่กำหนด</span>
  ) : (
    <>
      <div className={strong ? "font-semibold" : ""}>{baht(hourly)}/ชม.</div>
    </>
  );
const fmtStamp = (d) =>
  new Date(d).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });

export default function Log() {
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");

  useEffect(() => {
    api("/manager/salary-log").then(setLogs).catch((e) => setError(e.message));
  }, []);

  // รายชื่อพนักงานที่มีประวัติ ใช้ทำตัวกรอง
  const people = useMemo(() => {
    const m = new Map();
    (logs ?? []).forEach((l) => m.set(l.userId, l.userName || "ไม่ทราบชื่อ"));
    return [...m].sort((a, b) => a[1].localeCompare(b[1], "th"));
  }, [logs]);

  if (error) return <p className="text-rust">{error}</p>;
  if (!logs) return <p>กำลังโหลด…</p>;

  const rows = userId ? logs.filter((l) => l.userId === userId) : logs;

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Log การแก้ไขเงินเดือน</h2>
          <p className="mt-1 text-sm">
            บันทึกทุกครั้งที่มีการแก้ไขเงินเดือน ดูได้เฉพาะ Manager (แสดงล่าสุด 300 รายการ)
          </p>
        </div>
        <label className="grid gap-1 text-sm">
          พนักงาน
          <select value={userId} onChange={(e) => setUserId(e.target.value)}
            className="rounded-xl border border-ink/20 px-3 py-2 bg-white">
            <option value="">ทั้งหมด</option>
            {people.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 text-sm">ยังไม่มีประวัติการแก้ไขเงินเดือน</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th className="py-2 pr-4 font-medium">วันเวลา</th>
                <th className="px-2 font-medium">พนักงาน</th>
                <th className="px-2 font-medium">ผู้แก้ไข</th>
                <th className="px-2 font-medium text-right">ก่อนแก้</th>
                <th className="pl-2 font-medium text-right">หลังแก้</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {rows.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 pr-4 tnum whitespace-nowrap">{fmtStamp(l.createdAt)}</td>
                  <td className="px-2 font-medium">{l.userName || "ไม่ทราบชื่อ"}</td>
                  <td className="px-2">{l.changedByName || l.changedByEmail || "ไม่ทราบผู้แก้ไข"}</td>
                  <td className="px-2 text-right tnum whitespace-nowrap"><Amount hourly={l.oldHourlyRate} monthly={l.oldSalary} /></td>
                  <td className="pl-2 text-right tnum whitespace-nowrap"><Amount hourly={l.newHourlyRate} monthly={l.newSalary} strong /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
