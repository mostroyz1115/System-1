import { useEffect, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { api } from "./api.js";
import {
  LogOut, User, CalendarDays, CalendarOff, Users,
  ShieldCheck, Wallet, BadgeDollarSign, Receipt, ScrollText,
} from "lucide-react";
import Dashboard from "./Dashboard.jsx";
import Leave from "./Leave.jsx";
import MyWeek from "./MyWeek.jsx";
import Admin from "./Admin.jsx";
import UserMonth from "./UserMonth.jsx";
import Roles from "./Roles.jsx";
import Log from "./Log.jsx";
import Payroll from "./Payroll.jsx";
import Compensation from "./Compensation.jsx";
import Additions from "./Additions.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import "./effects.css";

// อ่านข้อมูลผู้ใช้ที่เก็บไว้ในเบราว์เซอร์ ถ้าค่าเสีย (เช่นเป็นข้อความ "undefined") ให้ล้างทิ้ง
// ไม่ให้หน้าเว็บขาวทั้งหน้า
function loadUser() {
  try {
    const u = JSON.parse(localStorage.getItem("user") || "null");
    return u && typeof u === "object" ? u : null;
  } catch {
    localStorage.removeItem("user");
    return null;
  }
}

const ROLE_LABEL = { pending: "รออนุมัติ", employee: "พนักงาน", admin: "Admin", manager: "Manager" };

export default function App() {
  const [user, setUser] = useState(loadUser);
  const [tab, setTab] = useState("me");
  const [viewUser, setViewUser] = useState(null); // พนักงานที่ Manager กดดูรายเดือน
  const [error, setError] = useState("");

  function save(u) {
    if (!u) return; // เซิร์ฟเวอร์ตอบกลับไม่มีข้อมูลผู้ใช้ ไม่บันทึกค่าว่างทับของเดิม
    localStorage.setItem("user", JSON.stringify(u));
    setUser(u);
  }

  // ดึงสิทธิ์ล่าสุดจากเซิร์ฟเวอร์ (เผื่อ Manager เพิ่งเปลี่ยนสิทธิ์)
  useEffect(() => {
    if (!user) return;
    api("/auth/me")
      .then(({ user: u }) => save(u))
      .catch(() => { });
  }, [user?.email]);

  async function onGoogle({ credential }) {
    try {
      const { token, user } = await api("/auth/google", {
        method: "POST",
        body: { credential },
      });
      if (!token || !user) throw new Error("เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง");
      localStorage.setItem("token", token);
      save(user);
    } catch (e) {
      setError(e.message);
    }
  }

  if (!user)
    return (
      <main className="relative min-h-screen grid place-items-center p-6">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="bg-ink text-white rounded-3xl p-10 w-full max-w-sm">
          <h1 className="text-3xl font-bold">เข้า–ออกงาน</h1>
          <p className="mt-2 text-white/70">
            เข้าสู่ระบบด้วยบัญชี Google ของบริษัท
          </p>
          <div className="mt-8">
            <GoogleLogin
              onSuccess={onGoogle}
              onError={() => setError("เข้าสู่ระบบไม่สำเร็จ")}
            />
          </div>
          {error && <p className="mt-4 text-sm text-amber">{error}</p>}
        </div>
      </main>
    );

  // ลบเฉพาะข้อมูลล็อกอิน ไม่ลบโหมดมืด/สว่างที่เลือกไว้
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };
  const isAdmin = user.role === "admin" || user.role === "manager";
  const isManager = user.role === "manager";
  const tabs = [
    { id: "me", label: "ของฉัน", icon: User },
    ...(!isManager ? [{ id: "week", label: "สรุปสัปดาห์", icon: CalendarDays }] : []),
    { id: "leave", label: "ลางาน", icon: CalendarOff },
    ...(isAdmin ? [{ id: "all", label: "พนักงานทั้งหมด", icon: Users }] : []),
    ...(isManager
      ? [
        { id: "roles", label: "กำหนดสิทธิ์", icon: ShieldCheck },
        { id: "comp", label: "กำหนดเงินเดือน", icon: Wallet },
        { id: "extra", label: "ค่าคอม", icon: BadgeDollarSign },
        { id: "payroll", label: "สรุปเงินเดือน", icon: Receipt },
        { id: "log", label: "Log", icon: ScrollText },
      ]
      : []),
  ];
  const current = tabs.some((t) => t.id === tab) ? tab : "me";

  if (user.role === "pending")
    return (
      <main className="relative min-h-screen grid place-items-center p-6">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="bg-ink text-white rounded-3xl p-10 w-full max-w-md text-center">
          {user.picture && (
            <img src={user.picture} alt="" referrerPolicy="no-referrer"
              className="size-16 rounded-full mx-auto mb-4" />
          )}
          <h1 className="text-2xl font-bold">ยินดีต้อนรับ {user.name}</h1>
          <p className="mt-3 text-white/70">
            บัญชีของคุณยังไม่ได้รับอนุมัติ กรุณารอ Manager ให้สิทธิ์การใช้งาน
            แล้วกด "ตรวจสอบสิทธิ์อีกครั้ง"
          </p>
          <div className="mt-8 flex gap-3">
            <button
              onClick={() => api("/auth/me").then(({ user: u }) => save(u)).catch(() => { })}
              className="flex-1 rounded-xl bg-teal py-3 font-semibold hover:bg-teal-600">
              ตรวจสอบสิทธิ์อีกครั้ง
            </button>
            <button onClick={logout}
              className="flex-1 rounded-xl bg-white text-ink py-3 font-semibold hover:bg-gray-200">
              ออกจากระบบ
            </button>
          </div>
        </div>
      </main>
    );
  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-8">
      <header className="flex items-center justify-between gap-4 mb-10">
        <nav className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  setViewUser(null);
                }}
                aria-label={t.label}
                className={`group relative flex items-center justify-center size-10 rounded-full transition-colors ${current === t.id ? "bg-ink text-white" : "hover:bg-ink/10"
                  }`}
              >
                <Icon size={20} strokeWidth={2} className="icon-bounce" />
                <span
                  role="tooltip"
                  className="pointer-events-none absolute top-full left-1/2 z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs text-white opacity-0 shadow-md transition-opacity duration-100 group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  {t.label}
                </span>
              </button>
            );
          })}
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden sm:block text-right leading-tight">
            <div className="text-sm">{user.name}</div>
            <div className="text-xs text-ink/60">{ROLE_LABEL[user.role]}</div>
          </div>
          {user.picture && (
            <img
              src={user.picture}
              alt=""
              className="size-9 rounded-full"
              referrerPolicy="no-referrer"
            />
          )}
          <ThemeToggle />
          <button
            onClick={logout}
            title="ออกจากระบบ"
            aria-label="ออกจากระบบ"
            className="group flex items-center justify-center size-10 rounded-xl border border-ink/10 bg-white text-ink/60 shadow-sm transition-all duration-200 hover:border-rust/20 hover:bg-rust/10 hover:text-rust hover:shadow-md active:scale-95"
          >
            <LogOut
              size={20}
              strokeWidth={2}
              className="icon-bounce transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </button>
        </div>
      </header>
      
      {current === "me" && <Dashboard />}
      {current === "week" && <MyWeek />}
      {current === "leave" && <Leave />}
      {current === "all" &&
        (viewUser && isManager ? (
          <UserMonth
            key={viewUser.id}
            user={viewUser}
            onBack={() => setViewUser(null)}
          />
        ) : (
          <Admin onSelect={isManager ? setViewUser : undefined} />
        ))}
      {current === "roles" && <Roles />}
      {current === "comp" && <Compensation />}
      {current === "extra" && <Additions />}
      {current === "payroll" && <Payroll />}
      {current === "log" && <Log />}
    </div>
  );
}
