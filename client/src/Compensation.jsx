import { useEffect, useState } from "react";
import { api } from "./api.js";

const str = (n) => (n === null || n === undefined ? "" : String(n));
const money = (n) =>
  n === null || n === undefined
    ? "—"
    : n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// คอลัมน์: พนักงาน (+ ปุ่มแก้ไข) | บาท/ชม.
const GRID = "grid gap-1 sm:gap-4 sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-center";
const field = "w-full rounded-xl border border-ink/20 px-3 py-2 bg-white tnum text-lg";

export default function Compensation() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // พนักงานที่กำลังแก้ไข
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api("/manager/compensation").then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-rust">{error}</p>;
  if (!data) return <p>กำลังโหลด…</p>;

  function onSaved(userId, res) {
    setData((d) => ({
      ...d,
      rows: d.rows.map((r) => (r.id === userId ? { ...r, hourlyRate: res.hourlyRate } : r)),
    }));
    const u = data.rows.find((r) => r.id === userId);
    setNotice(
      !res.changed ? `ค่าจ้างของ ${u.name} ไม่มีการเปลี่ยนแปลง`
        : res.hourlyRate === null ? `ล้างค่าจ้างของ ${u.name} แล้ว`
        : `บันทึกค่าจ้างของ ${u.name} แล้ว`
    );
    setEditing(null);
  }

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8">
      <h2 className="text-xl font-semibold">กำหนดเงิน</h2>
      <p className="mt-1 text-sm">
        กำหนดค่าจ้างเป็นบาทต่อชั่วโมงของพนักงานแต่ละคน ระบบคิดเงินจากจำนวนชั่วโมงที่ทำงานจริงเท่านั้น
        ไม่ได้กำหนดว่าต้องทำงานกี่วัน กดปุ่ม แก้ไข หลังชื่อพนักงานเพื่อกำหนดค่า
      </p>
      {notice && <p role="status" className="mt-3 text-sm text-teal">{notice}</p>}

      <div className={`${GRID} mt-5 text-sm font-medium max-sm:hidden`}>
        <span>พนักงาน</span>
        <span className="text-right">บาท/ชม.</span>
      </div>

      <ul className="mt-2 divide-y divide-ink/10">
        {data.rows.map((u) => (
          <li key={u.id} className={`${GRID} py-4`}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="min-w-0">
                <div className="font-medium truncate">{u.name}</div>
                <div className="text-sm text-ink/60 truncate">{u.email}</div>
              </div>
              <button onClick={() => { setNotice(""); setEditing(u); }}
                aria-label={`แก้ไขค่าจ้างของ ${u.name}`}
                className="shrink-0 rounded-xl border border-ink/20 px-4 py-1.5 text-sm font-medium hover:bg-ink/5">
                แก้ไข
              </button>
            </div>
            <div className="sm:text-right tnum font-medium">
              <span className="sm:hidden text-ink/60 text-sm font-normal">บาท/ชม. </span>
              {u.hourlyRate === null ? <span className="font-normal text-ink/60">ยังไม่กำหนด</span> : money(u.hourlyRate)}
            </div>
          </li>
        ))}
      </ul>

      {editing && (
        <EditDialog user={editing} onClose={() => setEditing(null)} onSaved={onSaved} />
      )}
    </section>
  );
}

function EditDialog({ user, onClose, onSaved }) {
  const initial = str(user.hourlyRate);
  const [hourly, setHourly] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      const res = await api(`/manager/users/${user.id}/salary`, {
        method: "PUT",
        body: { hourlyRate: hourly === "" ? null : Number(hourly) },
      });
      onSaved(user.id, res);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="edit-title"
        className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-md grid gap-4">
        <div>
          <h3 id="edit-title" className="text-xl font-semibold">แก้ไขค่าจ้าง</h3>
          <p className="text-sm text-ink/60">{user.name} · {user.email}</p>
        </div>

        <label className="grid gap-1 text-sm font-medium">
          บาท/ชม.
          <input type="number" className={field} min="0" step="0.01" inputMode="decimal" autoFocus
            value={hourly} placeholder="เช่น 100" onChange={(e) => setHourly(e.target.value)} />
        </label>

        <p className="text-sm text-ink/60">เว้นว่างเพื่อล้างค่าจ้าง</p>
        {error && <p role="alert" className="text-sm text-rust">{error}</p>}

        <div className="flex gap-3">
          <button type="button" onClick={onClose}
            className="flex-1 rounded-2xl border border-ink/20 py-3 font-semibold">ยกเลิก</button>
          <button type="submit" disabled={saving || hourly === initial}
            className="flex-1 rounded-2xl bg-teal text-white py-3 font-semibold disabled:opacity-40">บันทึก</button>
        </div>
      </form>
    </div>
  );
}
