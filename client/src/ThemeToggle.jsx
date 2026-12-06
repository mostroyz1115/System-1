import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import "./dark.css";
import "./effects.css";

// ปุ่มสลับโหมดมืด/สว่าง จำค่าที่เลือกไว้ในเบราว์เซอร์ (ครั้งแรกใช้ตามการตั้งค่าของเครื่อง)
// หน้าตาเหมือนปุ่มออกจากระบบ (ไอคอนอย่างเดียว) ชื่อปุ่มขึ้นเมื่อเอาเมาส์ชี้
export default function ThemeToggle({ className = "" }) {
  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
  const dark = theme === "dark";

  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* ใช้งานต่อได้แม้บันทึกค่าไม่ได้ */
    }
    setTheme(next);
  }

  const label = dark ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด";

  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className={`group flex items-center justify-center size-10 rounded-xl border border-ink/10 bg-white text-ink/60 shadow-sm transition-all duration-200 hover:bg-ink/10 hover:text-ink hover:shadow-md active:scale-95 ${className}`}
    >
      {dark ? (
        <Sun size={20} strokeWidth={2} className="icon-bounce" />
      ) : (
        <Moon size={20} strokeWidth={2} className="icon-bounce" />
      )}
    </button>
  );
}
