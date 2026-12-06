import { useState } from "react";
import AdditionForm from "./AdditionForm.jsx";
import AdditionItems from "./AdditionItems.jsx";
import AdditionLog from "./AdditionLog.jsx";
import AdditionFormRemove from "./AdditionFormRemove.jsx";

const VIEWS = [
  ["add", "เพิ่มค่าให้พนักงาน"],
  ["remove", "หักเงิน"],
  ["items", "ประเภทค่า"],
  ["log", "Log"],
];

export default function Additions() {
  const [view, setView] = useState("add");

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8">
      <h2 className="text-xl font-semibold">ค่าคอมและเงินเพิ่มของพนักงาน</h2>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="เมนูย่อย">
        {VIEWS.map(([id, label]) => (
          <button key={id} onClick={() => setView(id)} aria-pressed={view === id}
            className={`px-4 py-2 rounded-full font-medium ${view === id ? "bg-ink text-white" : "hover:bg-ink/10"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {view === "add" && <AdditionForm goItems={() => setView("items")} />}
        {view === "remove" && <AdditionFormRemove />}
        {view === "items" && <AdditionItems />}
        {view === "log" && <AdditionLog />}
      </div>
    </section>
  );
}
