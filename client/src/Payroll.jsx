import { useEffect, useState } from "react";
import { api } from "./api.js";
import { fmtDay } from "./utils.js";
import { todayKey } from "./format.js";

const shiftDays = (k, n) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

const money = (n) =>
  n === null || n === undefined
    ? "—"
    : n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtH = (n) => String(+Number(n ?? 0).toFixed(2));
const plus = (n) => (n > 0 ? money(n) : "—");
const minus = (n) => (n > 0 ? `−${money(n)}` : "—");

const navBtn = "rounded-full border border-ink/20 px-3 py-2 hover:bg-ink/5";

function Stat({ label, value, unit, tone = "paper", valueClass = "" }) {
  const dark = tone === "ink";
  return (
    <div className={`rounded-2xl p-4 ${dark ? "bg-ink text-white" : "bg-paper"}`}>
      <dt className={`text-sm ${dark ? "text-white/70" : "text-ink/60"}`}>{label}</dt>
      <dd className={`tnum text-2xl font-semibold ${valueClass}`}>
        {value} <span className="text-base font-normal">{unit}</span>
      </dd>
    </div>
  );
}

function PayrollRow({ r }) {
  return (
    <tr>
      <td className="py-3 pr-4">
        <div className="font-medium">{r.name}</div>
        <div className="text-ink/60">{r.email}</div>
      </td>
      <td className="px-2 text-right tnum">{money(r.hourlyRate)}</td>
      <td className="px-2 text-right tnum">{fmtH(r.workedHours)}</td>
      <td className={`px-2 text-right tnum ${r.outsideHours > 0 ? "text-rust font-medium" : ""}`}>
        {fmtH(r.outsideHours)}
      </td>
      <td className="px-2 text-right tnum">{fmtH(r.leaveHours)}</td>
      <td className="px-2 text-right tnum">{money(r.hoursPay)}</td>
      <td className="px-2 text-right tnum">{plus(r.additions)}</td>
      <td className="px-2 text-right tnum text-rust">{minus(r.deductions)}</td>
      <td className={`px-2 text-right tnum font-semibold ${r.net < 0 ? "text-rust" : ""}`}>
        {r.net === null
          ? <span className="font-normal text-ink/60">ยังไม่กำหนดค่าจ้าง</span>
          : money(r.net)}
      </td>
      <td className={`pl-2 text-right tnum ${r.forgotOutDays > 0 ? "text-rust font-medium" : ""}`}>
        {r.forgotOutDays}
      </td>
    </tr>
  );
}

export default function Payroll() {
  const [date, setDate] = useState(todayKey); // วันใดก็ได้ในสัปดาห์ที่ต้องการ
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setData(null);
    setError("");
    api(`/manager/payroll?period=week&date=${date}`)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [date]);

  const label = data ? `${fmtDay(data.period.from)} – ${fmtDay(data.period.to)}` : "…";
  const t = data?.totals;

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

        {error && <p role="alert" className="mt-4 text-sm text-rust">{error}</p>}
        {!data && !error && <p className="mt-4 text-sm">กำลังโหลด…</p>}

        {data && (
          <>
            {!data.period.complete && (
              <p className="mt-4 text-sm rounded-xl bg-amber/15 px-3 py-2" role="status">
                สัปดาห์นี้ยังไม่จบ ระบบนับชั่วโมงถึงปัจจุบัน ตัวเลขจะเปลี่ยนไปเมื่อมีการทำงานเพิ่ม
              </p>
            )}

            <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Stat label="ชั่วโมงทำงานรวม" value={fmtH(t.workedHours)} unit="ชม." />
              <Stat label="ค่าแรงจากชั่วโมงรวม" value={money(t.hoursPay)} unit="บาท" />
              <Stat label="เงินเพิ่มรวม (ค่าคอม ฯลฯ)" value={money(t.additions)} unit="บาท" />
              <Stat label="เงินหักรวม"
                value={`${t.deductions > 0 ? "−" : ""}${money(t.deductions)}`} unit="บาท"
                valueClass="text-rust" />
              <Stat label="ประมาณจ่ายสุทธิรวม (สัปดาห์)" value={money(t.net)} unit="บาท" tone="ink" />
            </dl>

            {t.withoutRate > 0 && (
              <p className="mt-3 text-sm text-ink/70">
                มีพนักงาน {t.withoutRate} คนที่ยังไม่ได้กำหนดค่าจ้าง (ยังไม่คิดค่าแรง) กำหนดได้ที่แท็บ กำหนดเงินเดือน
              </p>
            )}

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left align-bottom">
                    <th className="py-2 pr-4 font-medium">พนักงาน</th>
                    <th className="px-2 font-medium text-right">บาท/ชม.</th>
                    <th className="px-2 font-medium text-right">ทำงาน (ชม.)</th>
                    <th className="px-2 font-medium text-right">นอกเวลา (ชม.) **</th>
                    <th className="px-2 font-medium text-right">ลา (ชม.){!data.rule.paidLeave && " *"}</th>
                    <th className="px-2 font-medium text-right">ค่าแรงจากชั่วโมง</th>
                    <th className="px-2 font-medium text-right">เงินเพิ่ม</th>
                    <th className="px-2 font-medium text-right">เงินหัก</th>
                    <th className="px-2 font-medium text-right">สุทธิ (สัปดาห์)</th>
                    <th className="pl-2 font-medium text-right">ลืมออกงาน (วัน)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {data.rows.map((r) => <PayrollRow key={r.id} r={r} />)}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-ink/20 font-semibold">
                    <td className="py-3 pr-4">รวม</td>
                    <td />
                    <td className="px-2 text-right tnum">{fmtH(t.workedHours)}</td>
                    <td className="px-2 text-right tnum">{fmtH(t.outsideHours)}</td>
                    <td />
                    <td className="px-2 text-right tnum">{money(t.hoursPay)}</td>
                    <td className="px-2 text-right tnum">{money(t.additions)}</td>
                    <td className="px-2 text-right tnum text-rust">{minus(t.deductions)}</td>
                    <td className="px-2 text-right tnum">{money(t.net)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            {!data.rule.paidLeave && (
              <p className="mt-2 text-xs text-ink/60">* ชั่วโมงลาแสดงไว้เพื่อดูข้อมูล ไม่ถูกนับเป็นค่าแรง</p>
            )}
            <p className="mt-1 text-xs text-ink/60">
              ** ชั่วโมงที่ทำนอกเวลาทำงานที่กำหนด (ก่อนเริ่ม หลังเลิก หรือวันที่ไม่ได้กำหนด) ไม่คิดเงิน
              นอกจากเพิ่มเวลาทำงานให้ที่แท็บ กำหนดเงินเดือน
            </p>

            <details className="mt-6 text-sm">
              <summary className="cursor-pointer font-medium">วิธีคำนวณ</summary>
              <ul className="mt-2 grid gap-1 list-disc pl-5 text-ink/80">
                <li>ค่าแรงจากชั่วโมง = ชั่วโมงที่นับเงิน × บาทต่อชั่วโมง ไม่มีการกำหนดจำนวนวันทำงาน และไม่มีการหักเงินอัตโนมัติเพราะขาดวัน</li>
                <li>นับชั่วโมงถึงปัจจุบัน รอบที่ยังไม่กดออกงานของวันนี้นับถึงเวลาตอนนี้</li>
                <li>พนักงานที่กำหนดเวลาทำงานไว้ นับเฉพาะชั่วโมงที่ทำในช่วงเวลานั้น (รวมเวลาที่ Manager เพิ่มให้) ส่วนที่เกินไม่คิดเงิน ถ้าไม่ได้กำหนดเวลาทำงาน นับทุกชั่วโมงที่ทำจริง</li>
                <li>
                  {data.rule.paidLeave
                    ? "ชั่วโมงลานับเป็นชั่วโมงที่ได้รับค่าจ้าง"
                    : "ชั่วโมงลาไม่นับเป็นค่าแรง (คิดเงินจากชั่วโมงที่ทำงานจริงอย่างเดียว)"}
                </li>
                <li>เงินเพิ่ม = ค่าคอมและค่าอื่นๆ ที่เพิ่มให้พนักงาน โดยวันที่มีผลอยู่ในสัปดาห์นี้ (ไม่นับรายการที่ยกเลิก)</li>
                <li>เงินหัก = รายการหักเงินที่ Manager บันทึก โดยวันที่หักอยู่ในสัปดาห์นี้ (ไม่นับรายการที่ยกเลิก)</li>
                <li>สุทธิ = ค่าแรงจากชั่วโมง + เงินเพิ่ม − เงินหัก (ติดลบได้ถ้าหักมากกว่ารายได้)</li>
                <li>วันที่ลืมกดออกงานจะไม่นับชั่วโมงของรอบนั้น ควรให้พนักงานตรวจสอบก่อนปิดยอด</li>
                <li>เป็นตัวเลขประมาณการเพื่อประกอบการพิจารณา ไม่รวมภาษี ประกันสังคม หรือรายการอื่น</li>
              </ul>
            </details>
          </>
        )}
      </section>
    </div>
  );
}