import { useEffect, useState } from "react";
import { api } from "./api.js";
import { baht } from "./format.js";

const field = "rounded-xl border border-ink/20 px-3 py-2 bg-white";

export default function AdditionItems() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [def, setDef] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/manager/pay/items").then(setItems).catch((e) => setError(e.message));
  }, []);

  async function add(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const item = await api("/manager/pay/items", {
        method: "POST",
        body: { name, defaultAmount: def === "" ? null : Number(def) },
      });
      setItems((l) => [item, ...l]);
      setName(""); setDef("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const replace = (item) => setItems((l) => l.map((x) => (x.id === item.id ? item : x)));

  if (!items) return <p>{error || "กำลังโหลด…"}</p>;

  return (
    <div className="grid gap-5">
      <p className="text-sm">
        กำหนดว่าจะเพิ่มค่าอะไรให้พนักงานได้บ้าง เช่น ค่าคอมมิชชั่น โบนัส ค่าเดินทาง
        ประเภทที่ปิดใช้งานจะไม่ขึ้นให้เลือกตอนเพิ่มค่า แต่ประวัติเดิมยังอยู่ใน Log
      </p>

      <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <label className="grid gap-1 text-sm font-medium">ชื่อประเภทใหม่
          <input className={field} value={name} maxLength={60} required placeholder="เช่น ค่าคอมมิชชั่น"
            onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium">จำนวนเงินเริ่มต้น (ไม่บังคับ)
          <input type="number" className={`${field} tnum`} min="0.01" step="0.01" inputMode="decimal"
            value={def} placeholder="บาท" onChange={(e) => setDef(e.target.value)} />
        </label>
        <button type="submit" disabled={busy || !name.trim()}
          className="rounded-xl bg-teal text-white px-5 py-2.5 font-semibold disabled:opacity-40">เพิ่มประเภท</button>
      </form>
      {error && <p role="alert" className="text-sm text-rust">{error}</p>}

      {items.length === 0 ? (
        <p className="text-sm">ยังไม่มีประเภทค่า</p>
      ) : (
        <ul className="divide-y divide-ink/10">
          {items.map((i) => <ItemRow key={i.id} item={i} onChange={replace} />)}
        </ul>
      )}
    </div>
  );
}

function ItemRow({ item, onChange }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [def, setDef] = useState(item.defaultAmount === null ? "" : String(item.defaultAmount));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function put(body) {
    setBusy(true); setError("");
    try {
      onChange(await api(`/manager/pay/items/${item.id}`, { method: "PUT", body }));
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    if (await put({ name, defaultAmount: def === "" ? null : Number(def) })) setEditing(false);
  }

  return (
    <li className="py-3">
      {editing ? (
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-center">
          <input className={field} value={name} maxLength={60} required aria-label="ชื่อประเภท"
            onChange={(e) => setName(e.target.value)} />
          <input type="number" className={`${field} tnum`} min="0.01" step="0.01" inputMode="decimal"
            value={def} placeholder="จำนวนเริ่มต้น" aria-label="จำนวนเงินเริ่มต้น"
            onChange={(e) => setDef(e.target.value)} />
          <span className="flex gap-2">
            <button type="submit" disabled={busy} className="rounded-xl bg-teal text-white px-4 py-2 font-semibold disabled:opacity-40">บันทึก</button>
            <button type="button" onClick={() => { setEditing(false); setName(item.name); setError(""); }}
              className="rounded-xl border border-ink/20 px-4 py-2 font-semibold">ยกเลิก</button>
          </span>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-0">
            <span className={`font-medium ${item.active ? "" : "text-ink/50 line-through"}`}>{item.name}</span>
            {!item.active && <span className="ml-2 text-xs rounded-full bg-ink/10 px-2 py-0.5">ปิดใช้งาน</span>}
            <div className="text-sm text-ink/60">
              {item.defaultAmount === null ? "ไม่มีจำนวนเริ่มต้น" : `จำนวนเริ่มต้น ${baht(item.defaultAmount)}`}
            </div>
          </div>
          <button onClick={() => setEditing(true)} className="rounded-xl border border-ink/20 px-4 py-1.5 text-sm font-medium hover:bg-ink/5">แก้ไข</button>
          <button onClick={() => put({ active: !item.active })} disabled={busy}
            className="rounded-xl border border-ink/20 px-4 py-1.5 text-sm font-medium hover:bg-ink/5 disabled:opacity-40">
            {item.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-rust">{error}</p>}
    </li>
  );
}
