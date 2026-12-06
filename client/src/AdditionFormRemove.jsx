import { useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import { baht, todayKey } from "./format.js";

const round2 = (n) => Math.round(n * 100) / 100;
const field = "w-full rounded-xl border border-ink/20 px-3 py-2 bg-white";

export default function AdditionFormRemove() {
  const [users, setUsers] = useState(null);
  const [itemName, setItemName] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayKey());
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState(() => new Set());
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api("/manager/users")
      .then((u) => setUsers(u.filter((x) => x.role !== "pending")))
      .catch((e) => setError(e.message));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users ?? []).filter(
      (u) => !q || `${u.name} ${u.email}`.toLowerCase().includes(q)
    );
  }, [users, query]);

  if (!users) return <p>{error || "กำลังโหลด…"}</p>;

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const selectAllShown = () =>
    setSelected((s) => new Set([...s, ...filtered.map((u) => u.id)]));

  const name = itemName.trim();
  const amountNum = Number(amount);
  const validAmount = amount !== "" && Number.isFinite(amountNum) && round2(amountNum) > 0;
  const count = selected.size;
  const total = validAmount ? round2(amountNum * count) : 0;
  const canSubmit = name && validAmount && count > 0 && date && !busy;

  async function submit(e) {
    e.preventDefault();
    const ok = window.confirm(
      `หัก "${name}" ${baht(round2(amountNum))} จากพนักงาน ${count} คน (รวม ${baht(total)}) ใช่หรือไม่?`
    );
    if (!ok) return;

    setBusy(true); setError(""); setMsg("");
    try {
      const r = await api("/manager/pay/additions", {
        method: "POST",
        body: { kind: "deduction", itemName: name, amount: amountNum, date, note, userIds: [...selected] },
      });
      setMsg(`หัก "${name}" ${baht(round2(amountNum))} จากพนักงาน ${r.created} คนแล้ว (รวม ${baht(r.totalAmount)}) ดูได้ที่เมนู Log`);
      setSelected(new Set());
      setItemName("");
      setAmount("");
      setNote("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">หักค่า
          <input type="text" className={field} maxLength={60} required value={itemName}
            // placeholder="เช่น มาสาย, เบิกล่วงหน้า, ของเสียหาย"
            onChange={(e) => setItemName(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium">จำนวนเงินที่หักต่อคน (บาท)
          <input type="number" className={`${field} tnum`} min="0.01" step="0.01" inputMode="decimal" required
            value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium">วันที่หัก
          <input type="date" className={field} value={date} required onChange={(e) => setDate(e.target.value)} />
          <span className="text-xs font-normal text-ink/60">นับรวมในสรุปเงินเดือนของสัปดาห์ที่วันนี้อยู่</span>
        </label>
        <label className="grid gap-1 text-sm font-medium">เหตุผลที่หัก (ไม่บังคับ)
          <input type="text" className={field} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">เลือกพนักงาน <span className="font-normal text-sm">(เลือกแล้ว {count} คน)</span></h3>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <input type="search" placeholder="ค้นหาชื่อหรืออีเมล" aria-label="ค้นหาพนักงาน"
              value={query} onChange={(e) => setQuery(e.target.value)}
              className="rounded-xl border border-ink/20 px-3 py-1.5" />
            <button type="button" onClick={selectAllShown} className="underline">เลือกทั้งหมดที่แสดง</button>
            <button type="button" onClick={() => setSelected(new Set())} className="underline">ล้างที่เลือก</button>
          </div>
        </div>
        <ul className="mt-3 max-h-80 overflow-y-auto rounded-2xl border border-ink/15 divide-y divide-ink/10">
          {filtered.length === 0 && <li className="p-4 text-sm">ไม่พบพนักงาน</li>}
          {filtered.map((u) => (
            <li key={u.id}>
              <label className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-ink/5">
                <input type="checkbox" className="size-4" checked={selected.has(u.id)} onChange={() => toggle(u.id)} />
                <span className="min-w-0">
                  <span className="block font-medium truncate">{u.name}</span>
                  <span className="block text-sm text-ink/60 truncate">{u.email}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl bg-paper p-4 text-sm" role="status">
        {name && validAmount && count > 0
          ? <>จะหัก <strong>{name}</strong> <strong className="tnum">{baht(round2(amountNum))}</strong> จากพนักงาน <strong>{count}</strong> คน รวม <strong className="tnum">{baht(total)}</strong></>
          : "ระบุว่าหักค่าอะไร ใส่จำนวนเงิน และเลือกพนักงานอย่างน้อย 1 คน"}
      </div>

      {error && <p role="alert" className="text-sm text-rust">{error}</p>}
      {msg && <p role="status" className="text-sm text-teal">{msg}</p>}

      <div>
        <button type="submit" disabled={!canSubmit}
          className="rounded-2xl bg-rust text-white px-6 py-3 font-semibold disabled:opacity-40">
          หักเงินพนักงานที่เลือก
        </button>
      </div>
    </form>
  );
}