import { useEffect, useState } from "react";
import { api } from "./api.js";
import { fmtDuration, fmtDay, STATUS } from "./utils.js";

// onSelect: ส่งมาเฉพาะ Manager เพื่อให้กดที่ชื่อดูปฏิทินรายเดือนได้
export default function Admin({ onSelect }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/admin/week").then(setRows).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-rust">{error}</p>;
  if (!rows) return <p>กำลังโหลด…</p>;

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8 overflow-x-auto">
      <h2 className="text-xl font-semibold">พนักงานทั้งหมด · สัปดาห์นี้</h2>
      {onSelect && <p className="mt-1 text-sm">กดที่ชื่อพนักงานเพื่อดูสถานะรายวันทั้งเดือน</p>}
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left">
            <th className="py-2 pr-4 font-medium">พนักงาน</th>
            {rows[0]?.days.map((d) => <th key={d.date} className="px-2 font-medium">{fmtDay(d.date)}</th>)}
            <th className="pl-4 font-medium text-right">รวม</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink/10">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="py-3 pr-4">
                {onSelect ? (
                  <button onClick={() => onSelect(r)} className="font-medium underline text-left">{r.name}</button>
                ) : (
                  <div className="font-medium">{r.name}</div>
                )}
                <div className="text-ink/60">{r.email}</div>
              </td>
              {r.days.map((d) => (
                <td key={d.date} className="px-2" title={STATUS[d.status].label}>
                  <span className={`inline-block size-3 rounded-full ${STATUS[d.status].color}`} />
                </td>
              ))}
              <td className="pl-4 text-right tnum">{fmtDuration(r.summary.workedMinutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
