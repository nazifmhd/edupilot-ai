"use client";

import { useState } from "react";
import { MapPin, User } from "lucide-react";
import { useStore } from "@/lib/store";
import { DAYS, DAYS_SHORT, hhmm } from "@/lib/util";
import { PortalTitle, useStudent } from "@/components/portal-kit";
import { cx, EmptyState } from "@/components/ui";

export default function PortalTimetable() {
  const ctx = useStudent();
  const s = useStore();
  const todayIdx = Math.min(4, (new Date().getDay() + 6) % 7);
  const [day, setDay] = useState(todayIdx);
  if (!ctx) return null;
  const items = ctx.studentSlots.filter((x) => x.day === day).sort((a, b) => a.start - b.start);

  return (
    <>
      <PortalTitle title="Schedule" />
      <div className="grid grid-cols-5 gap-1.5 rounded-2xl bg-white p-1.5 shadow-card">
        {DAYS_SHORT.map((d, i) => {
          const count = ctx.studentSlots.filter((x) => x.day === i).length;
          return (
            <button key={d} onClick={() => setDay(i)} className={cx("rounded-xl py-2 text-center transition", day === i ? "bg-brand text-white shadow-card" : "text-ink-2 hover:bg-paper-2")}>
              <span className="block text-[0.78rem] font-bold">{d}</span>
              <span className={cx("text-[0.66rem]", day === i ? "text-white/80" : "text-ink-3")}>{count} class{count === 1 ? "" : "es"}</span>
            </button>
          );
        })}
      </div>
      <h2 className="mt-5 mb-2 text-[0.78rem] font-bold tracking-wide text-ink-3 uppercase">{DAYS[day]}</h2>
      {items.length === 0 ? (
        <EmptyState title="No classes" body="A free day for independent study." />
      ) : (
        <ol className="relative space-y-3 border-l-2 border-line pl-4">
          {items.map((x) => {
            const course = s.courses.find((c) => c.id === x.courseId)!;
            const program = s.programs.find((p) => p.id === course.programId)!;
            return (
              <li key={x.id} className="relative">
                <span className="absolute top-4 -left-[1.4rem] h-3 w-3 rounded-full border-2 border-white" style={{ background: program.accent }} />
                <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
                  <p className="text-[0.74rem] font-bold text-ink-3 tabular-nums">
                    {hhmm(x.start)} – {hhmm(x.end)} · {x.kind}
                  </p>
                  <p className="mt-0.5 text-[0.95rem] font-bold text-ink">
                    {course.code} · {course.title}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 text-[0.78rem] text-ink-2">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {s.rooms.find((r) => r.id === x.roomId)?.name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5" /> {s.users.find((u) => u.id === x.lecturerId)?.name}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
