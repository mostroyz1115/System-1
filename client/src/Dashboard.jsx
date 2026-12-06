import { useEffect, useState, useCallback } from "react";
import { api } from "./api.js";
import { fmtTime, fmtDateLong, fmtDay, fmtDuration, STATUS } from "./utils.js";

export default function Dashboard() {
  const [today, setToday] = useState(null);
  const [week, setWeek] = useState(null);
  const [offset, setOffset] = useState(0); // เวลาเซิร์ฟเวอร์ - เวลาเครื่อง
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [t, w] = await Promise.all([api("/attendance/today"), api("/attendance/week")]);
    setOffset(new Date(t.serverTime) - Date.now());
    setToday(t);
    setWeek(w);
  }, []);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  async function act(path) {
    setBusy(true); setError("");
    try { await api(path, { method: "POST" }); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const serverNow = now + offset;
  const sessions = today?.sessions ?? [];
  const working = !!today?.isWorking;
  const required = today?.requiredMinutes ?? 480;

  // รวมทุกรอบ รอบที่ยังเปิดอยู่นับถึงปัจจุบัน
  const worked = sessions.reduce((sum, s) => {
    const end = s.clockOut ? new Date(s.clockOut).getTime() : serverNow;
    return sum + (end - new Date(s.clockIn).getTime()) / 60000;
  }, 0);
  const pct = Math.min(100, (worked / required) * 100);
  const hasStarted = sessions.length > 0;

  return (
    <div className="grid gap-6">
      <section className="bg-ink text-white rounded-2xl p-4 sm:p-5 grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-white/70">{fmtDateLong(serverNow)}</p>
          <p className="tnum font-bold leading-none mt-2 text-4xl sm:text-5xl">{fmtTime(serverNow, true)}</p>
          <div className="mt-8 flex gap-3">
            <button disabled={busy || working} onClick={() => act("/attendance/clock-in")}
              className="flex-1 rounded-2xl bg-teal py-4 text-lg font-semibold disabled:opacity-30 hover:bg-teal-600">
              {hasStarted ? `เข้างานรอบที่ ${sessions.length + 1}` : "เข้างาน"}
            </button>
            <button disabled={busy || !working} onClick={() => act("/attendance/clock-out")}
              className="flex-1 rounded-2xl bg-white text-ink py-4 text-lg font-semibold disabled:opacity-30 hover:bg-gray-200">ออกงาน</button>
          </div>
          {error && <p className="mt-3 text-sm text-amber">{error}</p>}
        </div>

        <div className="grid content-center gap-4">
          <ul className="grid gap-2">
            {sessions.length === 0 && <li className="text-white/70">ยังไม่มีการเข้างานวันนี้</li>}
            {sessions.map((s, i) => (
              <li key={i} className="flex items-baseline justify-between border-b border-white/15 pb-2">
                <span className="text-white/70">รอบที่ {i + 1}</span>
                <span className="tnum text-xl font-semibold">
                  {fmtTime(s.clockIn)}–{s.clockOut ? fmtTime(s.clockOut) : "…"}
                </span>
              </li>
            ))}
          </ul>
          <Row label="ทำงานรวมวันนี้" value={hasStarted ? fmtDuration(worked) : "—"} />
          {working && (
            <Row label="ออกงานได้ตั้งแต่" value={today.expectedOut ? fmtTime(today.expectedOut) : "ตอนนี้"} />
          )}
          <div>
            <div className="h-3 rounded-full bg-white/15 overflow-hidden">
              <div className={`h-full ${pct >= 100 ? "bg-teal" : "bg-amber"}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-sm text-white/70">
              {!hasStarted ? "กดเข้างานเพื่อเริ่มนับ 8 ชั่วโมง"
                : pct >= 100 ? "ครบ 8 ชั่วโมงแล้ว"
                  : `เหลืออีก ${fmtDuration(required - worked)}`}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-3xl p-6 sm:p-8">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold">สัปดาห์นี้</h2>
          <span className="text-sm font-medium">เข้า - ออกงาน</span>
        </div>

        <ul className="mt-2 divide-y divide-ink/10">
          {week?.days.map((d) => (
            <li key={d.date} className="flex items-center gap-4 py-3">
              <span className={`size-3 rounded-full shrink-0 ${STATUS[d.status].color}`} />
              <span className="w-28 font-medium shrink-0">{fmtDay(d.date)}</span>
              <span className="flex-1 text-sm">{STATUS[d.status].label}</span>
              <span className="tnum text-sm text-right">
                {d.sessions.map((s, i) => (
                  <span key={i} className="block">
                    {fmtTime(s.clockIn)}–{s.clockOut ? fmtTime(s.clockOut) : "…"}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const Row = ({ label, value }) => (
  <div className="flex items-baseline justify-between border-b border-white/15 pb-2">
    <span className="text-white/70">{label}</span>
    <span className="tnum text-2xl font-semibold">{value}</span>
  </div>
);
