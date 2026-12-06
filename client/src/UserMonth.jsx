import { useCallback, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import thLocale from "@fullcalendar/core/locales/th";
import { api } from "./api.js";
import { STATUS, fmtDay, fmtTime, fmtDuration } from "./utils.js";
import "./calendar-status.css";

const pad = (n) => String(n).padStart(2, "0");
const HIDDEN = ["upcoming", "off"]; // ไม่แสดงบนปฏิทิน
const SUMMARY = [
  ["complete", "ครบ 8 ชม."],
  ["short", "ไม่ครบ 8 ชม."],
  ["forgot_out", "ลืมออกงาน"],
  ["absent", "ไม่ได้ทำงาน"],
  ["leave", "ลางาน"],
];

export default function UserMonth({ user, onBack }) {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const month = useRef(null);

  const load = useCallback(async (m) => {
    try {
      setData(await api(`/manager/users/${user.id}/month?month=${m}`));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [user.id]);

  const onDatesSet = ({ view }) => {
    const d = view.currentStart;
    month.current = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    setSelected(null);
    load(month.current);
  };

  const events = (data?.days ?? [])
    .filter((d) => !HIDDEN.includes(d.status))
    .map((d) => ({
      start: d.date, allDay: true,
      title: STATUS[d.status].label,
      classNames: [`st-${d.status}`],
    }));

  const day = data?.days.find((d) => d.date === selected);

  return (
    <div className="grid gap-6">
      <section className="bg-white rounded-3xl p-4 sm:p-8">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="underline text-sm">กลับ</button>
          {user.picture && <img src={user.picture} alt="" className="size-10 rounded-full" referrerPolicy="no-referrer" />}
          <div className="min-w-0">
            <h2 className="text-xl font-semibold truncate">{user.name}</h2>
            <p className="text-sm text-ink/60 truncate">{user.email}</p>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-rust">{error}</p>}

        <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {SUMMARY.map(([key, label]) => (
            <div key={key} className="flex items-center gap-2">
              <span className={`size-3 rounded-full ${STATUS[key].color}`} />
              <dt>{label}</dt>
              <dd className="font-semibold tnum">{data ? data.counts[key] : "–"} วัน</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4">
          <FullCalendar
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            locale={thLocale}
            firstDay={1}
            height="auto"
            datesSet={onDatesSet}
            events={events}
            dayMaxEvents={2}
            dateClick={({ dateStr }) => setSelected(dateStr)}
            eventClick={({ event }) => setSelected(event.startStr.slice(0, 10))}
          />
        </div>
      </section>

      {day && (
        <section className="bg-white rounded-3xl p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className={`size-3 rounded-full ${STATUS[day.status].color}`} />
            <h3 className="text-lg font-semibold">{fmtDay(day.date)}</h3>
            <span className="text-sm">{STATUS[day.status].label}</span>
          </div>
          {day.sessions.length === 0 ? (
            <p className="mt-3 text-sm">ไม่มีบันทึกเข้า–ออกงานในวันนี้</p>
          ) : (
            <ul className="mt-3 divide-y divide-ink/10">
              {day.sessions.map((s, i) => (
                <li key={i} className="flex justify-between py-2 text-sm">
                  <span>รอบที่ {i + 1}</span>
                  <span className="tnum">
                    {fmtTime(s.clockIn)}–{s.clockOut ? fmtTime(s.clockOut) : "ไม่ได้กดออกงาน"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {day.workedMinutes > 0 && (
            <p className="mt-3 text-sm">ทำงานรวม {fmtDuration(day.workedMinutes)}</p>
          )}
          {day.leave && (
            <p className="mt-1 text-sm">
              ลางาน{day.leave.allDay ? "ทั้งวัน" : ` ${day.leave.startTime}–${day.leave.endTime}`}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
