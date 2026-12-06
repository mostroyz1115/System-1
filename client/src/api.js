const RAW = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:4000/api" : "");
const BASE = RAW.replace(/\/+$/, "");
if (!BASE) console.error("ยังไม่ได้ตั้งค่า VITE_API_URL ตอน build กรุณาตั้งแล้ว deploy ใหม่");

const TIMEOUT_MS = 60_000;
let redirecting = false;

// error ที่รู้สถานะ HTTP (เรียกใช้เหมือน Error ปกติ: e.message)
export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const statusMessage = (status) => {
  if (status === 403) return "ไม่มีสิทธิ์ใช้งานส่วนนี้";
  if (status === 404) return "ไม่พบข้อมูลหรือ API ที่เรียก";
  if (status === 429) return "ทำรายการบ่อยเกินไป กรุณารอสักครู่";
  if (status === 502 || status === 503 || status === 504)
    return "เซิร์ฟเวอร์ยังไม่พร้อม (อาจกำลังเริ่มทำงาน) กรุณาลองใหม่ในอีกสักครู่";
  return "เกิดข้อผิดพลาด";
};

export async function api(path, { method = "GET", body, timeout = TIMEOUT_MS } = {}) {
  const token = localStorage.getItem("token");
  const hasBody = body !== undefined;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);

  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      signal: ctrl.signal,
      headers: {
        ...(hasBody && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: hasBody ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new ApiError(
      e.name === "AbortError"
        ? "เซิร์ฟเวอร์ตอบช้าเกินไป กรุณาลองใหม่"
        : "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่",
    );
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));

  // token หมดอายุ/ไม่ถูกต้อง -> ล้างข้อมูลแล้วกลับหน้า login (ยกเว้นตอนกำลัง login เอง)
  if (res.status === 401 && token && path !== "/auth/google" && !redirecting) {
    redirecting = true;
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    location.reload();
  }

  if (!res.ok) throw new ApiError(data.message || statusMessage(res.status), res.status);
  return data;
}