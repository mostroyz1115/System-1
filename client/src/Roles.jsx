import { useEffect, useState } from "react";
import { api } from "./api.js";

const LABEL = { pending: "ไม่รู้จัก", employee: "พนักงาน", admin: "Admin", manager: "Manager" };

export default function Roles() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const load = () => api("/manager/users").then(setUsers).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function change(u, role) {
    setError(""); setSaved("");
    try {
      await api(`/manager/users/${u.id}/role`, { method: "PATCH", body: { role } });
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, role } : x)));
      setSaved(`เปลี่ยนสิทธิ์ของ ${u.name} เป็น ${LABEL[role]} แล้ว`);
    } catch (e) {
      setError(e.message);
      load();
    }
  }

  if (!users) return <p>{error || "กำลังโหลด…"}</p>;

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8">
      <h2 className="text-xl font-semibold">กำหนดสิทธิ์พนักงาน</h2>
      <p className="mt-1 text-sm">
        พนักงานจะแสดงในรายการนี้หลังจากล็อกอินเข้าระบบครั้งแรก สิทธิ์ใหม่มีผลทันที
      </p>
      {error && <p className="mt-3 text-sm text-rust">{error}</p>}
      {saved && <p className="mt-3 text-sm text-teal" role="status">{saved}</p>}

      <ul className="mt-4 divide-y divide-ink/10">
        {users.map((u) => (
          <li key={u.id} className="flex items-center gap-4 py-3">
            {u.picture
              ? <img src={u.picture} alt="" className="size-9 rounded-full" referrerPolicy="no-referrer" />
              : <span className="size-9 rounded-full bg-ink/10" />}
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{u.name}</div>
              <div className="text-sm text-ink/60 truncate">{u.email}</div>
            </div>
            {u.role === "manager" ? (
              <span className="text-sm font-medium px-3 py-1 rounded-full bg-ink text-white">Manager</span>
            ) : (
              <select
                aria-label={`สิทธิ์ของ ${u.name}`}
                value={u.role}
                onChange={(e) => change(u, e.target.value)}
                className="rounded-xl border border-ink/20 px-3 py-2 bg-white"
              >
                <option value="pending">{LABEL.pending}</option>
                <option value="employee">{LABEL.employee}</option>
                <option value="admin">{LABEL.admin}</option>
              </select>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
