import { useEffect, useState } from "react";
import { api } from "./api.js";
import { STATUS, fmtDay, fmtTime, fmtDuration } from "./utils.js";
import { num, baht, fmtDate, todayKey, summarizeSchedule } from "./format.js";

const shiftDays = (k, n) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const fmtH = (n) => String(+Number(n).toFixed(2));

export default function MyWeek() {
  const [date, setDate] = useState(todayKey());
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setData(null); setError("");
    api(`/attendance/summary?date=${date}`)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [date]);

  const navBtn = "rounded-full border border-ink/20 px-3 py-2 hover:bg-ink/5 disabled:opacity-30";
  const label = data ? `${fmtDay(data.period.from)} – ${fmtDay(data.period.to)}` : "…";
  const isCurrent = data ? !data.period.complete : true;

  return (
    <div className="grid gap-6">
      <section className="bg-white rounded-3xl p-6 sm:p-8">
        <h2 className="text-xl font-semibold">สรุปสัปดาห์ของฉัน</h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={() => setDate(shiftDays(date, -7))} className={navBtn} aria-label="สัปดาห์ก่อนหน้า">←</button>
          <span className="min-w-56 text-center font-medium tnum">{label}</span>
          <button onClick={() => setDate(shiftDays(date, 7))} disabled={isCurrent} className={navBtn} aria-label="สัปดาห์ถัดไป">→</button>
          {!isCurrent && (
            <button onClick={() => setDate(todayKey())} className="underline text-sm">กลับมาสัปดาห์นี้</button>
          )}
        </div>
        {error && <p className="mt-4 text-sm text-rust">{error}</p>}
        {!data && !error && <p className="mt-4 text-sm">กำลังโหลด…</p>}
        {data && <Banner data={data} />}
      </section>

      {data && (
        <>
          <section className="bg-white rounded-3xl p-6 sm:p-8">
            <h3 className="text-lg font-semibold">รายวัน</h3>
            <ul className="mt-3 divide-y divide-ink/10">
              {data.days.map((d) => (
                <li key={d.date} className="grid gap-1 py-3 sm:grid-cols-[8rem_1fr_auto] sm:items-center sm:gap-4">
                  <span className="flex items-center gap-3 font-medium">
                    <span className={`size-3 rounded-full shrink-0 ${STATUS[d.status].color}`} />
                    {fmtDay(d.date)}
                  </span>
                  <span className="text-sm">
                    {STATUS[d.status].label}
                    {d.leave && (
                      <span className="ml-2 text-ink/60">(ลา {fmtH(d.leaveHours)} ชม.)</span>
                    )}
                  </span>
                  <span className="text-sm tnum sm:text-right">
                    {d.sessions.map((s, i) => (
                      <span key={i} className="block">
                        {fmtTime(s.clockIn)}–{s.clockOut ? fmtTime(s.clockOut) : "ไม่ได้กดออกงาน"}
                      </span>
                    ))}
                    {d.workedMinutes > 0 && (
                      <span className="block text-ink/60">รวม {fmtDuration(d.workedMinutes)}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <Pay data={data} />
        </>
      )}
    </div>
  );
}

function Banner({ data }) {
  const { pay, period, schedule, extensions } = data;
  const sched = summarizeSchedule(schedule);
  return (
    <div className="mt-4 grid gap-2">
      <p role="status" className="rounded-xl bg-paper px-3 py-2 text-sm">
        {pay.workedHours > 0
          ? <>ทำงานแล้ว <strong>{fmtH(pay.workedHours)} ชม.</strong> ใน {pay.workedDays} วัน
            {pay.hasSchedule && <> (คิดเงิน <strong>{fmtH(pay.payableHours)} ชม.</strong>)</>}</>
          : "ยังไม่มีชั่วโมงทำงานในสัปดาห์นี้"}
      </p>
      <p className="text-sm text-ink/70">
        {sched ? <>เวลาทำงานที่กำหนด: <span className="tnum">{sched}</span></> : "ยังไม่ได้กำหนดเวลาทำงาน (นับทุกชั่วโมงที่ทำจริง)"}
      </p>
      {extensions.length > 0 && (
        <p className="text-sm text-ink/70">
          เวลาทำงานที่เพิ่มให้:{" "}
          {extensions.map((e, i) => (
            <span key={e.id} className="tnum">{i > 0 && " · "}{fmtDay(e.date)} {e.startTime}–{e.endTime}</span>
          ))}
        </p>
      )}
      {pay.outsideHours > 0 && (
        <p role="status" className="rounded-xl bg-amber/15 px-3 py-2 text-sm">
          ทำงานนอกเวลาที่กำหนด <strong>{fmtH(pay.outsideHours)} ชม.</strong> ไม่คิดเงิน
          ถ้าได้รับอนุญาตให้ทำเพิ่ม ให้แจ้งผู้จัดการเพื่อเพิ่มเวลาทำงานให้
        </p>
      )}
      {pay.forgotOutDays > 0 && (
        <p role="alert" className="rounded-xl bg-rust/10 px-3 py-2 text-sm">
          มี {pay.forgotOutDays} วันที่ลืมกดออกงาน ชั่วโมงของรอบนั้นยังไม่ถูกนับ กรุณาแจ้งผู้จัดการ
        </p>
      )}
      {!period.complete && (
        <p className="text-sm text-ink/60">
          สัปดาห์นี้ยังไม่จบ ระบบนับชั่วโมงถึงปัจจุบัน ตัวเลขจะเปลี่ยนไปเมื่อคุณทำงานเพิ่ม
        </p>
      )}
    </div>
  );
}

function ItemList({ items, sign, color }) {
  return (
    <ul className="mt-1 grid gap-1 text-sm">
      {items.map((a) => (
        <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span>
            {a.itemName}
            <span className="text-ink/60"> · {fmtDate(a.date)}{a.note ? ` · ${a.note}` : ""}</span>
          </span>
          <span className={`tnum ${color}`}>{sign} {num(a.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

function Pay({ data }) {
  const { pay, additions } = data;
  const row = "flex items-baseline justify-between gap-4 py-3";
  const plusItems = additions.filter((a) => (a.kind ?? "addition") === "addition");
  const minusItems = additions.filter((a) => a.kind === "deduction");

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8">
      <h3 className="text-lg font-semibold">เงินสัปดาห์นี้ (ประมาณการ)</h3>

      {!pay.hasRate && (
        <p className="mt-3 text-sm rounded-xl bg-amber/15 px-3 py-2">
          ยังไม่ได้กำหนดค่าจ้างของคุณ จึงยังคำนวณค่าแรงไม่ได้ กรุณาติดต่อผู้จัดการ
        </p>
      )}

      <dl className="mt-2 divide-y divide-ink/10">
        <div className={row}>
          <dt>
            ค่าแรงจากชั่วโมงที่ทำงาน
            <span className="block text-sm text-ink/60">
              {pay.hasRate
                ? `${fmtH(pay.payableHours)} ชม. × ${num(pay.hourlyRate)} บาท/ชม.`
                : "—"}
            </span>
            {pay.outsideHours > 0 && (
              <span className="block text-sm text-ink/60">
                ไม่นับชั่วโมงนอกเวลาที่กำหนด {fmtH(pay.outsideHours)} ชม.
              </span>
            )}
            {pay.leaveHours > 0 && !pay.paidLeave && (
              <span className="block text-sm text-ink/60">
                ชั่วโมงลา {fmtH(pay.leaveHours)} ชม. ไม่นับเป็นค่าแรง
              </span>
            )}
          </dt>
          <dd className="tnum font-medium">{pay.hoursPay === null ? "—" : `+ ${num(pay.hoursPay)}`}</dd>
        </div>

        <div className={row}>
          <dt className="min-w-0">
            ได้เงินเพิ่ม
            {plusItems.length === 0
              ? <span className="block text-sm text-ink/60">ไม่มีเงินเพิ่มในสัปดาห์นี้</span>
              : <ItemList items={plusItems} sign="+" color="text-teal" />}
          </dt>
          <dd className="tnum font-medium text-teal">
            {pay.additionsTotal > 0 ? `+ ${num(pay.additionsTotal)}` : "—"}
          </dd>
        </div>

        <div className={row}>
          <dt className="min-w-0">
            ถูกหักเงิน
            {minusItems.length === 0
              ? <span className="block text-sm text-ink/60">ไม่มีรายการหักในสัปดาห์นี้</span>
              : <ItemList items={minusItems} sign="−" color="text-rust" />}
          </dt>
          <dd className="tnum font-medium text-rust">
            {pay.deductionsTotal > 0 ? `− ${num(pay.deductionsTotal)}` : "—"}
          </dd>
        </div>

        <div className={`${row} text-lg`}>
          <dt className="font-semibold">ประมาณรับสุทธิ</dt>
          <dd className="tnum font-semibold">{pay.net === null ? "—" : baht(pay.net)}</dd>
        </div>
      </dl>

      <ul className="mt-4 grid gap-1 list-disc pl-5 text-sm text-ink/70">
        <li>
          คิดเงินจากชั่วโมงที่ทำงานจริง
          {pay.hasSchedule ? " ภายในเวลาทำงานที่ผู้จัดการกำหนด" : ""}
          {" "}ไม่มีการหักเงินอัตโนมัติเพราะไม่ได้มาทำงานบางวัน รายการหักเงินมาจากที่ผู้จัดการบันทึกเท่านั้น
        </li>
        <li>วันที่ลืมกดออกงานจะไม่นับชั่วโมงของรอบนั้น ถ้ามีรายการนี้ให้แจ้งผู้จัดการ</li>
        <li>เป็นตัวเลขประมาณการ ไม่รวมภาษี ประกันสังคม หรือรายการอื่น</li>
      </ul>
    </section>
  );
}
