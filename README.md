# ระบบเข้า–ออกงาน (เวอร์ชัน 1)

ทำแล้ว: ล็อกอิน Google, Dashboard (วันที่/เวลา real time), ปุ่มเข้างาน–ออกงาน,
คำนวณ 8 ชั่วโมง + เวลาออกงานที่เร็วที่สุด, สรุปรายสัปดาห์, มุมมองผู้ดูแลระบบ

## ตั้งค่า
1. Google Cloud Console → Credentials → สร้าง OAuth Client ID (Web)
   เพิ่ม Authorized JavaScript origins: http://localhost:5173
2. Server: `cd server && cp .env.example .env` (ใส่ค่าให้ครบ) → `npm i && npm run dev`
3. Client: `cd client && cp .env.example .env` (ใส่ Client ID เดียวกัน) → `npm i && npm run dev`
4. เปิด http://localhost:5173 (ต้องมี MongoDB รันอยู่)

ผู้ดูแลระบบ = อีเมลที่อยู่ใน ADMIN_EMAILS

## เฟสถัดไป
- ประวัติย้อนหลัง + ปฏิทิน (FullCalendar) และกดลา — มี model `Leave` เตรียมไว้แล้ว
- เพิ่ม route `/api/leaves` และหน้าอนุมัติลาสำหรับแอดมิน
