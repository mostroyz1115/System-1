import { useCallback, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import thLocale from "@fullcalendar/core/locales/th";
import { api } from "./api.js";
import { fmtDay } from "./utils.js";

const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const timeText = (l) => (l.allDay ? "" : ` ${l.startTime}–${l.endTime}`);
const fmtH = (n) => String(+Number(n).toFixed(2));
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

// จำนวนวันตั้งแต่ start ถึง end (YYYY-MM-DD) จำกัดไม่เกิน 62 วัน
function countDays(start, end) {
  if (!start || !end || end < start) return 0;
  const [y1, m1, d1] = start.split("-").map(Number);
  const [y2, m2, d2] = end.split("-").map(Number);
  const n = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000) + 1;
  return Math.min(n, 62);
}

const field = "w-full rounded-xl border border-ink/20 px-3 py-2 bg-white";

export default function Leave() {
  const [data, setData] = useState({ max: 2, dayHours: 8, leaves: [] });
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const calRef = useRef(null);
  const range = useRef(null);

  const load = useCallback(async (r = range.current) => {
    if (!r) return;
    setData(await api(`/leaves?from=${r.from}&to=${r.to}`));
  }, []);

  const onDatesSet = (a) => {
    const last = new Date(a.end);
    last.setDate(last.getDate() - 1);
    range.current = { from: toKey(a.start), to: toKey(last) };
    load().catch((e) => setError(e.message));
  };

  const onSelect = ({ start, end }) => {
    const last = new Date(end);
    last.setDate(last.getDate() - 1);
    setError("");
    setForm({
      startDate: toKey(start), endDate: toKey(last), type: "annual",
      allDay: true, startTime: "09:00", endTime: "12:00", reason: "",
    });
  };

  const closeForm = () => { setForm(null); calRef.current?.getApi().unselect(); };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // สรุปชั่วโมงที่ฟอร์มนี้จะลา (แสดงให้ดูเฉยๆ ไม่มีโควตา)
  const plan = (() => {
    if (!form) return null;
    const per = form.allDay
      ? data.dayHours
      : Math.min(data.dayHours, Math.max(0, (toMin(form.endTime) - toMin(form.startTime)) / 60));
    const days = countDays(form.startDate, form.endDate);
    return { per, days, total: per * days };
  })();

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await api("/leaves", { method: "POST", body: form });
      closeForm();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id) {
    if (!window.confirm("ยกเลิกการลานี้?")) return;
    try {
      await api(`/leaves/${id}`, { method: "DELETE" });
      await load();
    } catch (err) { setError(err.message); }
  }

  // วันที่คนลาครบแล้ว แสดงเป็นพื้นหลังสีแดงอ่อน
  const counts = {};
  data.leaves.forEach((l) => { counts[l.date] = (counts[l.date] || 0) + 1; });
  const events = [
    ...data.leaves.map((l) => ({
      id: l.id, start: l.date, allDay: true,
      title: `${l.mine ? "ฉัน" : l.name}${timeText(l)}`,
      classNames: [l.mine ? "leave-mine" : "leave-other"],
    })),
    ...Object.keys(counts).filter((d) => counts[d] >= data.max).map((d) => ({
      start: d, allDay: true, display: "background", backgroundColor: "rgba(180,67,47,0.16)",
    })),
  ];

  const today = toKey(new Date());
  const mine = data.leaves.filter((l) => l.mine);

  return (
    <div className="grid gap-6">
      <section className="bg-white rounded-3xl p-4 sm:p-8">
        <h2 className="text-xl font-semibold">ปฏิทินลางาน</h2>
        <p className="mt-1 text-sm">
          กดวันที่ในปฏิทิน หรือลากเลือกหลายวัน เพื่อลางาน ลาได้ไม่เกิน {data.max} คนต่อวัน
          วันที่พื้นหลังสีแดงคือมีคนลาครบแล้ว
        </p>

        {error && !form && <p className="mt-2 text-sm text-rust">{error}</p>}
        <div className="mt-4">
          <FullCalendar
            ref={calRef}
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            locale={thLocale}
            firstDay={1}
            height="auto"
            selectable
            selectAllow={({ start }) => toKey(start) >= today}
            select={onSelect}
            datesSet={onDatesSet}
            events={events}
            dayMaxEvents={3}
          />
        </div>
      </section>

      <section className="bg-white rounded-3xl p-6 sm:p-8">
        <h2 className="text-xl font-semibold">การลาของฉัน (เดือนที่แสดงอยู่)</h2>
        {mine.length === 0 ? (
          <p className="mt-3 text-sm">ยังไม่มีการลาในเดือนนี้ กดวันที่ในปฏิทินเพื่อเริ่มลางาน</p>
        ) : (
          <ul className="mt-3 divide-y divide-ink/10">
            {mine.map((l) => (
              <li key={l.id} className="flex items-center gap-4 py-3 text-sm">
                <span className="w-28 font-medium">{fmtDay(l.date)}</span>
                {l.date >= today && (
                  <button onClick={() => cancel(l.id)} className="underline text-rust">ยกเลิก</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {form && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4 overflow-y-auto"
          role="dialog" aria-modal="true" aria-label="ฟอร์มลางาน"
          onKeyDown={(e) => e.key === "Escape" && closeForm()}>
          <form onSubmit={submit} className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-md grid gap-4">
            <h3 className="text-xl font-semibold">ลางาน</h3>

            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-sm">ตั้งแต่วันที่
                <input type="date" className={field} value={form.startDate} min={today} required
                  onChange={(e) => { set("startDate", e.target.value); if (form.endDate < e.target.value) set("endDate", e.target.value); }} />
              </label>
              <label className="grid gap-1 text-sm">ถึงวันที่
                <input type="date" className={field} value={form.endDate} min={form.startDate} required
                  onChange={(e) => set("endDate", e.target.value)} />
              </label>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.allDay} onChange={(e) => set("allDay", e.target.checked)} />
              ลาทั้งวัน
            </label>

            {!form.allDay && (
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-sm">เวลาเริ่ม
                  <input type="time" className={field} value={form.startTime} required onChange={(e) => set("startTime", e.target.value)} />
                </label>
                <label className="grid gap-1 text-sm">เวลาสิ้นสุด
                  <input type="time" className={field} value={form.endTime} required onChange={(e) => set("endTime", e.target.value)} />
                </label>
              </div>
            )}
            
            {error && <p className="text-sm text-rust">{error}</p>}

            <div className="flex gap-3">
              <button type="button" onClick={closeForm} className="flex-1 rounded-2xl border border-ink/20 py-3 font-semibold">ปิด</button>
              <button type="submit" disabled={busy || !plan?.days} className="flex-1 rounded-2xl bg-teal text-white py-3 font-semibold disabled:opacity-40">บันทึกการลา</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
