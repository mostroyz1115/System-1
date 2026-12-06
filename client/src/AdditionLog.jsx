import { useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import { num, baht, fmtStamp, fmtDate } from "./format.js";

export default function AdditionLog() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [itemId, setItemId] = useState("");
  const [kindFilter, setKindFilter] = useState("")

  useEffect(() => {
    api("/manager/pay/additions").then(setRows).catch((e) => setError(e.message));
  }, []);

  const people = useMemo(() => {
    const m = new Map();
    (rows ?? []).forEach((r) => m.set(r.userId, r.userName || "ไม่ทราบชื่อ"));
    return [...m].sort((a, b) => a[1].localeCompare(b[1], "th"));
  }, [rows]);
  const kinds = useMemo(() => {
    const names = new Set((rows ?? []).map((r) => r.itemName || "ไม่ทราบประเภท"));
    return [...names].sort((a, b) => a.localeCompare(b, "th"));
  }, [rows]);

  async function voidRow(r) {
    const verb = r.kind === "deduction" ? "หักเงิน" : "เพิ่มเงิน";
    if (!window.confirm(`ยกเลิกรายการ${verb} "${r.itemName}" ${baht(r.amount)} ของ ${r.userName}?\nรายการจะยังอยู่ใน Log และไม่ถูกนับในสรุปเงินเดือน`)) return;
    try {
      const updated = await api(`/manager/pay/additions/${r.id}/void`, { method: "POST" });
      setRows((l) => l.map((x) => (x.id === updated.id ? updated : x)));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  if (!rows) return <p>{error || "กำลังโหลด…"}</p>;

  const kindOf = (r) => r.kind ?? "addition";
  const shown = rows.filter(
    (r) =>
      (!userId || r.userId === userId) &&
      (!itemId || (r.itemName || "ไม่ทราบประเภท") === itemId) &&
      (!kindFilter || kindOf(r) === kindFilter)
  );
  const active = shown.filter((r) => r.status === "active");
  const addTotal = active.filter((r) => kindOf(r) === "addition").reduce((s, r) => s + r.amount, 0);
  const dedTotal = active.filter((r) => kindOf(r) === "deduction").reduce((s, r) => s + r.amount, 0);
  const net = addTotal - dedTotal;
  const sel = "rounded-xl border border-ink/20 px-3 py-2 bg-white";

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm">
          บันทึกทุกครั้งที่มีการเพิ่มค่าให้พนักงาน เรียงใหม่สุดก่อน (แสดงล่าสุด 300 รายการ) ดูได้เฉพาะ Manager
        </p>
        <div className="flex flex-wrap gap-3 text-sm">
          <label className="grid gap-1">ชนิด
            <select className={sel} value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
              <option value="">ทั้งหมด</option>
              <option value="addition">เพิ่มเงิน</option>
              <option value="deduction">หักเงิน</option>
            </select>
          </label>
          <label className="grid gap-1">พนักงาน
            <select className={sel} value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">ทั้งหมด</option>
              {people.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
            </select>
          </label>
          <label className="grid gap-1">ประเภท
            <select className={sel} value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="">ทั้งหมด</option>
              {kinds.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-rust">{error}</p>}

      {shown.length === 0 ? (
        <p className="text-sm">ยังไม่มีประวัติการเพิ่มค่า</p>
      ) : (
        <>
          <p className="text-sm">
            รวมที่แสดง (ไม่นับที่ยกเลิก):{" "}
            เพิ่ม <strong className="tnum text-teal">+{baht(addTotal)}</strong>{" · "}
            หัก <strong className="tnum text-rust">−{baht(dedTotal)}</strong>{" · "}
            สุทธิ <strong className="tnum">{baht(net)}</strong>
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left align-bottom">
                  <th className="py-2 pr-4 font-medium">บันทึกเมื่อ</th>
                  <th className="px-2 font-medium">พนักงาน</th>
                  <th className="px-2 font-medium">ประเภท</th>
                  <th className="px-2 font-medium text-right">จำนวน (บาท)</th>
                  <th className="px-2 font-medium">วันที่มีผล</th>
                  <th className="px-2 font-medium">หมายเหตุ</th>
                  <th className="px-2 font-medium">ผู้เพิ่ม</th>
                  <th className="pl-2 font-medium">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {shown.map((r) => {
                  const void_ = r.status === "void";
                  const ded = kindOf(r) === "deduction";
                  return (
                    <tr key={r.id} className={void_ ? "text-ink/50" : ""}>
                      <td className="py-3 pr-4 tnum whitespace-nowrap">{fmtStamp(r.createdAt)}</td>
                      <td className="px-2 font-medium">{r.userName || "ไม่ทราบชื่อ"}</td>
                      <td className="px-2">
                        <span className={`mr-2 rounded-full px-2 py-0.5 text-xs ${ded ? "bg-rust/10 text-rust" : "bg-teal/10 text-teal"}`}>
                          {ded ? "หักเงิน" : "เพิ่มเงิน"}
                        </span>
                        {r.itemName}
                      </td>
                      <td className={`px-2 text-right tnum whitespace-nowrap ${void_ ? "line-through" : `font-semibold ${ded ? "text-rust" : "text-teal"}`}`}>
                        {ded ? "−" : "+"}{num(r.amount)}
                      </td>
                      <td className="px-2 tnum whitespace-nowrap">{fmtDate(r.date)}</td>
                      <td className="px-2">{r.note || "—"}</td>
                      <td className="px-2">{r.createdByName || r.createdByEmail || "ไม่ทราบ"}</td>
                      <td className="pl-2 whitespace-nowrap">
                        {void_ ? (
                          <span>ยกเลิกแล้ว
                            <span className="block text-xs">โดย {r.voidedByName || "ไม่ทราบ"} · {fmtStamp(r.voidedAt)}</span>
                          </span>
                        ) : (
                          <button onClick={() => voidRow(r)} className="underline text-rust">ยกเลิกรายการ</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
