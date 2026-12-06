import { useEffect, useState } from "react";
import { api } from "./api.js";
import { fmtDay } from "./utils.js";

const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shiftDays = (k, n) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const money = (n) =>
  n === null || n === undefined
    ? "—"
    : n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtH = (n) => String(+Number(n).toFixed(2));

export default function Payroll() {
  const [date, setDate] = useState(() => toKey(new Date())); // วันใดก็ได้ในสัปดาห์ที่ต้องการ
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setData(null); setError("");
    api(`/manager/payroll?period=week&date=${date}`)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [date]);

  const label = data ? `${fmtDay(data.period.from)} – ${fmtDay(data.period.to)}` : "…";
  const navBtn = "rounded-full border border-ink/20 px-3 py-2 hover:bg-ink/5";

  return (
    <div className="grid gap-6">
      <section className="bg-white rounded-3xl p-6 sm:p-8">
        <h2 className="text-xl font-semibold">สรุปเงินเดือนพนักงาน · รายสัปดาห์</h2>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={() => setDate(shiftDays(date, -7))} className={navBtn} aria-label="สัปดาห์ก่อนหน้า">←</button>
          <span className="min-w-56 text-center font-medium tnum">{label}</span>
          <button onClick={() => setDate(shiftDays(date, 7))} className={navBtn} aria-label="สัปดาห์ถัดไป">→</button>
          <input type="date" value={date} aria-label="เลือกวันที่ในสัปดาห์ที่ต้องการ"
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="rounded-xl border border-ink/20 px-3 py-2" />
        </div>

        {error && <p className="mt-4 text-sm text-rust">{error}</p>}
        {!data && !error && <p className="mt-4 text-sm">กำลังโหลด…</p>}

        {data && (
          <>
            {!data.period.complete && (
              <p className="mt-4 text-sm rounded-xl bg-amber/15 px-3 py-2" role="status">
                สัปดาห์นี้ยังไม่จบ ระบบนับชั่วโมงถึงปัจจุบัน ตัวเลขจะเปลี่ยนไปเมื่อมีการทำงานเพิ่ม
              </p>
            )}

            <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl bg-paper p-4">
                <dt className="text-sm text-ink/60">ชั่วโมงทำงานรวม</dt>
                <dd className="tnum text-2xl font-semibold">{fmtH(data.totals.workedHours)} <span className="text-base font-normal">ชม.</span></dd>
              </div>
              <div className="rounded-2xl bg-paper p-4">
                <dt className="text-sm text-ink/60">ค่าแรงจากชั่วโมงรวม</dt>
                <dd className="tnum text-2xl font-semibold">{money(data.totals.hoursPay)} <span className="text-base font-normal">บาท</span></dd>
              </div>
              <div className="rounded-2xl bg-paper p-4">
                <dt className="text-sm text-ink/60">เงินเพิ่มรวม (ค่าคอม ฯลฯ)</dt>
                <dd className="tnum text-2xl font-semibold">{money(data.totals.additions)} <span className="text-base font-normal">บาท</span></dd>
              </div>
              <div className="rounded-2xl bg-paper p-4">
                <dt className="text-sm text-ink/60">เงินหักรวม</dt>
                <dd className="tnum text-2xl font-semibold text-rust">
                  {data.totals.deductions > 0 ? "−" : ""}{money(data.totals.deductions)} <span className="text-base font-normal">บาท</span>
                </dd>
              </div>
              <div className="rounded-2xl bg-ink text-white p-4">
                <dt className="text-sm text-white/70">ประมาณจ่ายสุทธิรวม (สัปดาห์)</dt>
                <dd className="tnum text-2xl font-semibold">{money(data.totals.net)} <span className="text-base font-normal">บาท</span></dd>
              </div>
            </dl>
            {data.totals.withoutRate > 0 && (
              <p className="mt-3 text-sm text-ink/70">
                มีพนักงาน {data.totals.withoutRate} คนที่ยังไม่ได้กำหนดค่าจ้าง (ยังไม่คิดค่าแรง) กำหนดได้ที่แท็บ กำหนดเงินเดือน
              </p>
            )}

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left align-bottom">
                    <th className="py-2 pr-4 font-medium">พนักงาน</th>
                    <th className="px-2 font-medium text-right">บาท/ชม.</th>
                    <th className="px-2 font-medium text-right">ทำงาน (ชม.)</th>
                    <th className="px-2 font-medium text-right">ลา (ชม.){!data.rule.paidLeave && " *"}</th>
                    <th className="px-2 font-medium text-right">ค่าแรงจากชั่วโมง</th>
                    <th className="px-2 font-medium text-right">เงินเพิ่ม</th>
                    <th className="px-2 font-medium text-right">เงินหัก</th>
                    <th className="px-2 font-medium text-right">สุทธิ (สัปดาห์)</th>
                    <th className="pl-2 font-medium text-right">ลืมออกงาน (วัน)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {data.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4">
                        <div className="font-medium">{r.name}</div>
                        <div className="text-ink/60">{r.email}</div>
                      </td>
                      <td className="px-2 text-right tnum">{money(r.hourlyRate)}</td>
                      <td className="px-2 text-right tnum">{fmtH(r.workedHours)}</td>
                      <td className="px-2 text-right tnum">{fmtH(r.leaveHours)}</td>
                      <td className="px-2 text-right tnum">{money(r.hoursPay)}</td>
                      <td className="px-2 text-right tnum">{r.additions > 0 ? money(r.additions) : "—"}</td>
                      <td className="px-2 text-right tnum text-rust">{r.deductions > 0 ? `−${money(r.deductions)}` : "—"}</td>
                      <td className="px-2 text-right tnum font-semibold">
                        {r.net === null ? <span className="font-normal text-ink/60">ยังไม่กำหนดค่าจ้าง</span> : money(r.net)}
                      </td>
                      <td className={`pl-2 text-right tnum ${r.forgotOutDays > 0 ? "text-rust font-medium" : ""}`}>{r.forgotOutDays}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-ink/20 font-semibold">
                    <td className="py-3 pr-4">รวม</td>
                    <td />
                    <td className="px-2 text-right tnum">{fmtH(data.totals.workedHours)}</td>
                    <td />
                    <td className="px-2 text-right tnum">{money(data.totals.hoursPay)}</td>
                    <td className="px-2 text-right tnum">{money(data.totals.additions)}</td>
                    <td className="px-2 text-right tnum text-rust">{data.totals.deductions > 0 ? `−${money(data.totals.deductions)}` : "—"}</td>
                    <td className="px-2 text-right tnum">{money(data.totals.net)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            {!data.rule.paidLeave && (
              <p className="mt-2 text-xs text-ink/60">* ชั่วโมงลาแสดงไว้เพื่อดูข้อมูล ไม่ถูกนับเป็นค่าแรง</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
