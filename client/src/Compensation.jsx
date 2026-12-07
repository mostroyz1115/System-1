import { useEffect, useState } from "react";
import { api } from "./api.js";
import { DAY_NAMES, fmtDate, summarizeSchedule, todayKey } from "./format.js";

const str = (n) => (n === null || n === undefined ? "" : String(n));
const money = (n) =>
  n === null || n === undefined
    ? "—"
    : n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// คอลัมน์: พนักงาน (+ ปุ่มแก้ไข) | บาท/ชม. | เวลาทำงาน
const GRID = "grid gap-1 sm:gap-4 sm:grid-cols-[minmax(0,1fr)_7rem_14rem] sm:items-center";
const field = "w-full rounded-xl border border-ink/20 px-3 py-2 bg-white";

const emptyWeek = () => Array.from({ length: 7 }, (_, day) => ({ day, on: false, start: "09:00", end: "18:00" }));
const toWeek = (schedule = []) =>
  emptyWeek().map((d) => {
    const e = schedule.find((s) => s.day === d.day);
    return e ? { ...d, on: true, start: e.start, end: e.end } : d;
  });
const toSchedule = (week) => week.filter((d) => d.on).map(({ day, start, end }) => ({ day, start, end }));

export default function Compensation() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api("/manager/staff").then((d) => setRows(d.rows)).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-rust">{error}</p>;
  if (!rows) return <p>กำลังโหลด…</p>;

  const editing = rows.find((r) => r.id === editingId) ?? null;

  // อัปเดตแถวตามผลที่บันทึกสำเร็จ (done = บันทึกครบ ปิดหน้าต่าง)
  function onUpdate(id, patch, done) {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    if (done) {
      const name = patch.name ?? rows.find((r) => r.id === id).name;
      setNotice(`บันทึกข้อมูลของ ${name} แล้ว`);
      setEditingId(null);
    }
  }

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8">
      <h2 className="text-xl font-semibold">กำหนดเงินเดือน</h2>
      <p className="mt-1 text-sm">
        กดปุ่ม แก้ไข หลังชื่อพนักงานเพื่อแก้ชื่อ ค่าจ้างต่อชั่วโมง เวลาทำงานรายวัน และเพิ่มเวลาทำงานให้เฉพาะวัน
        ระบบคิดเงินจากชั่วโมงที่ทำงานจริง และถ้ากำหนดเวลาทำงานไว้ จะนับเฉพาะชั่วโมงที่ทำในช่วงเวลานั้น
      </p>
      {notice && <p role="status" className="mt-3 text-sm text-teal">{notice}</p>}

      <div className={`${GRID} mt-5 text-sm font-medium max-sm:hidden`}>
        <span>พนักงาน</span>
        <span className="text-right">บาท/ชม.</span>
        <span>เวลาทำงาน</span>
      </div>

      <ul className="mt-2 divide-y divide-ink/10">
        {rows.map((u) => {
          const sched = summarizeSchedule(u.schedule);
          return (
            <li key={u.id} className={`${GRID} py-4`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="min-w-0">
                  <div className="font-medium truncate">{u.name}</div>
                  <div className="text-sm text-ink/60 truncate">
                    {u.email}{u.nameEdited ? ` · ชื่อ Google: ${u.googleName}` : ""}
                  </div>
                </div>
                <button onClick={() => { setNotice(""); setEditingId(u.id); }}
                  aria-label={`แก้ไขข้อมูลของ ${u.name}`}
                  className="shrink-0 rounded-xl border border-ink/20 px-4 py-1.5 text-sm font-medium hover:bg-ink/5">
                  แก้ไข
                </button>
              </div>
              <div className="sm:text-right tnum font-medium">
                <span className="sm:hidden text-ink/60 text-sm font-normal">บาท/ชม. </span>
                {u.hourlyRate === null ? <span className="font-normal text-ink/60">ยังไม่กำหนด</span> : money(u.hourlyRate)}
              </div>
              <div className="text-sm">
                <span className="sm:hidden text-ink/60">เวลาทำงาน </span>
                {sched ?? <span className="text-ink/60">ไม่ได้กำหนด (นับทุกชั่วโมง)</span>}
              </div>
            </li>
          );
        })}
      </ul>

      {editing && (
        <EditDialog key={editing.id} user={editing} onClose={() => setEditingId(null)} onUpdate={onUpdate} />
      )}
    </section>
  );
}

function EditDialog({ user, onClose, onUpdate }) {
  const [name, setName] = useState(user.name);
  const [hourly, setHourly] = useState(str(user.hourlyRate));
  const [week, setWeek] = useState(() => toWeek(user.schedule));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const cleanName = name.replace(/\s+/g, " ").trim();
  const nameDirty = cleanName !== user.name;
  const rateDirty = hourly !== str(user.hourlyRate);
  const sched = toSchedule(week);
  const schedDirty = JSON.stringify(sched) !== JSON.stringify(user.schedule ?? []);
  const badTimes = week.some((d) => d.on && (!d.start || !d.end || d.end <= d.start));
  const dirty = nameDirty || rateDirty || schedDirty;

  const setDay = (day, patch) => setWeek((w) => w.map((d) => (d.day === day ? { ...d, ...patch } : d)));

  async function save(e) {
    e.preventDefault();
    if (badTimes) return setError("เวลาเริ่มต้องน้อยกว่าเวลาสิ้นสุด");
    setSaving(true); setError("");
    const updates = {};
    try {
      if (nameDirty) {
        const r = await api(`/manager/staff/${user.id}/name`, { method: "PUT", body: { name } });
        updates.name = r.name; updates.googleName = r.googleName; updates.nameEdited = r.nameEdited;
      }
      if (rateDirty) {
        const r = await api(`/manager/users/${user.id}/salary`, {
          method: "PUT", body: { hourlyRate: hourly === "" ? null : Number(hourly) },
        });
        updates.hourlyRate = r.hourlyRate;
      }
      if (schedDirty) {
        const r = await api(`/manager/staff/${user.id}/schedule`, { method: "PUT", body: { schedule: sched } });
        updates.schedule = r.schedule;
      }
      onUpdate(user.id, updates, true);
    } catch (err) {
      setError(err.message);
      if (Object.keys(updates).length) onUpdate(user.id, updates, false); // ส่วนที่บันทึกสำเร็จแล้วอัปเดตในรายการ
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="edit-title"
        className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-xl grid gap-6 my-auto">
        <div>
          <h3 id="edit-title" className="text-xl font-semibold">แก้ไขข้อมูลพนักงาน</h3>
          <p className="text-sm text-ink/60">{user.email}</p>
        </div>

        <form id="staff-form" onSubmit={save} className="grid gap-5">
          <label className="grid gap-1 text-sm font-medium">
            ชื่อพนักงาน
            <input className={field} value={name} maxLength={100} autoFocus
              onChange={(e) => setName(e.target.value)} />
            <span className="text-xs font-normal text-ink/60">
              เก็บแยกจากชื่อใน Google (ชื่อ Google: {user.googleName}) เว้นว่างเพื่อกลับไปใช้ชื่อจาก Google
            </span>
          </label>

          <label className="grid gap-1 text-sm font-medium">
            ค่าจ้าง (บาท/ชม.)
            <input type="number" className={`${field} tnum`} min="0" step="0.01" inputMode="decimal"
              value={hourly} placeholder="เช่น 100" onChange={(e) => setHourly(e.target.value)} />
            <span className="text-xs font-normal text-ink/60">เว้นว่างเพื่อล้างค่าจ้าง</span>
          </label>

          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">เวลาทำงานรายวัน</legend>
            <p className="text-xs text-ink/60">
              ติ๊กวันที่ทำงานแล้วกำหนดเวลาเริ่ม–สิ้นสุด ระบบนับค่าแรงเฉพาะชั่วโมงที่ทำในช่วงนี้
              ทำนอกช่วงหรือในวันที่ไม่ได้ติ๊กจะไม่คิดเงิน นอกจากเพิ่มเวลาทำงานให้ (ด้านล่าง)
              ถ้าไม่ติ๊กเลยสักวัน ระบบจะนับทุกชั่วโมงที่ทำจริง
            </p>
            <ul className="grid gap-2">
              {week.map((d) => (
                <li key={d.day} className="grid grid-cols-[7rem_1fr_1fr] items-center gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4" checked={d.on}
                      onChange={(e) => setDay(d.day, { on: e.target.checked })} />
                    {DAY_NAMES[d.day]}
                  </label>
                  <input type="time" className={field} value={d.start} disabled={!d.on}
                    aria-label={`${DAY_NAMES[d.day]} เวลาเริ่ม`}
                    onChange={(e) => setDay(d.day, { start: e.target.value })} />
                  <input type="time" className={field} value={d.end} disabled={!d.on}
                    aria-label={`${DAY_NAMES[d.day]} เวลาสิ้นสุด`}
                    onChange={(e) => setDay(d.day, { end: e.target.value })} />
                </li>
              ))}
            </ul>
            {badTimes && <p className="text-sm text-rust">เวลาเริ่มต้องน้อยกว่าเวลาสิ้นสุด</p>}
          </fieldset>
        </form>

        <Extensions userId={user.id} />

        {error && <p role="alert" className="text-sm text-rust">{error}</p>}

        <div className="flex gap-3">
          <button type="button" onClick={onClose}
            className="flex-1 rounded-2xl border border-ink/20 py-3 font-semibold">ปิด</button>
          <button type="submit" form="staff-form" disabled={saving || !dirty || badTimes}
            className="flex-1 rounded-2xl bg-teal text-white py-3 font-semibold disabled:opacity-40">บันทึก</button>
        </div>
      </div>
    </div>
  );
}

// เพิ่มเวลาทำงานให้พนักงานเฉพาะวัน (บันทึกทันทีเมื่อกดเพิ่ม ไม่ต้องรอกดบันทึกด้านล่าง)
function Extensions({ userId }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [date, setDate] = useState(todayKey());
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("20:00");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    api(`/manager/staff/${userId}/extensions`).then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [userId]);

  async function add() {
    setBusy(true); setError("");
    try {
      await api(`/manager/staff/${userId}/extensions`, {
        method: "POST", body: { date, startTime: start, endTime: end, note },
      });
      setNote("");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`ยกเลิกเวลาทำงานเพิ่ม ${fmtDate(item.date)} ${item.startTime}–${item.endTime}?`)) return;
    try {
      await api(`/manager/staff/extensions/${item.id}/void`, { method: "POST" });
      setItems((l) => l.filter((x) => x.id !== item.id));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="grid gap-3 rounded-2xl bg-paper p-4">
      <div>
        <h4 className="text-sm font-medium">เพิ่มเวลาทำงานให้เฉพาะวัน</h4>
        <p className="text-xs text-ink/60">
          หลังเวลาเลิกงานที่กำหนด ระบบไม่คิดเงินเพิ่มให้ จนกว่าจะเพิ่มเวลาทำงานตรงนี้
          ชั่วโมงที่ทำในช่วงที่เพิ่มจะถูกนับเป็นค่าแรง
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_6.5rem_6.5rem]">
        <input type="date" className={field} value={date} aria-label="วันที่" onChange={(e) => setDate(e.target.value)} />
        <input type="time" className={field} value={start} aria-label="เวลาเริ่ม" onChange={(e) => setStart(e.target.value)} />
        <input type="time" className={field} value={end} aria-label="เวลาสิ้นสุด" onChange={(e) => setEnd(e.target.value)} />
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <input type="text" className={field} value={note} maxLength={200} placeholder="หมายเหตุ (ไม่บังคับ)"
          aria-label="หมายเหตุ" onChange={(e) => setNote(e.target.value)} />
        <button type="button" onClick={add} disabled={busy || !date || !start || !end}
          className="rounded-xl bg-teal text-white px-5 py-2 font-semibold disabled:opacity-40">เพิ่ม</button>
      </div>
      {error && <p role="alert" className="text-sm text-rust">{error}</p>}

      {items === null ? (
        <p className="text-sm">กำลังโหลด…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-ink/60">ยังไม่มีเวลาทำงานเพิ่ม (แสดงย้อนหลัง 14 วันและวันข้างหน้า)</p>
      ) : (
        <ul className="divide-y divide-ink/10 text-sm">
          {items.map((it) => (
            <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="font-medium">{fmtDate(it.date)}</span>{" "}
                <span className="tnum">{it.startTime}–{it.endTime}</span>
                {it.note && <span className="text-ink/60"> · {it.note}</span>}
              </span>
              <button type="button" onClick={() => remove(it)} className="underline text-rust">ยกเลิก</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
