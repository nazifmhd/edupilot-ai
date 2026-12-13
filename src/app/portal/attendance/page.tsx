"use client";

import { useStore } from "@/lib/store";
import { attendanceRate } from "@/lib/rules";
import { fmtDate } from "@/lib/util";
import { PortalTitle, Tile, useStudent } from "@/components/portal-kit";
import { Progress, StatusBadge } from "@/components/ui";
import { Ring } from "@/components/charts";

export default function PortalAttendance() {
  const ctx = useStudent();
  const s = useStore();
  if (!ctx) return null;
  const recs = s.attendance.filter((a) => a.studentId === ctx.student.id).sort((a, b) => b.date.localeCompare(a.date));
  const rate = attendanceRate(recs);
  const courses = s.courses.filter((c) => c.programId === ctx.student.programId);
  return (
    <>
      <PortalTitle title="Attendance" back="/portal" />
      <Tile className="flex items-center gap-4">
        <Ring value={rate} label={`${Math.round(rate)}%`} size={84} color={rate < 80 ? "var(--color-rose)" : "var(--color-mint)"} />
        <div>
          <p className="text-sm font-bold text-ink">Overall attendance</p>
          <p className="text-[0.8rem] text-ink-3">{recs.length} sessions recorded · 85% keeps you in good standing</p>
        </div>
      </Tile>
      <Tile className="mt-3 space-y-3">
        {courses.map((c) => {
          const ids = s.slots.filter((x) => x.courseId === c.id).map((x) => x.id);
          const r = attendanceRate(recs.filter((a) => ids.includes(a.slotId)));
          return (
            <div key={c.id}>
              <div className="flex justify-between text-[0.8rem]">
                <span className="font-semibold text-ink">{c.code}</span>
                <span className="font-bold tabular-nums">{r}%</span>
              </div>
              <Progress className="mt-1" value={r} tone={r < 75 ? "rose" : r < 85 ? "amber" : "mint"} />
            </div>
          );
        })}
      </Tile>
      <h2 className="mt-5 mb-2 text-[0.78rem] font-bold tracking-wide text-ink-3 uppercase">Recent</h2>
      <ul className="divide-y divide-line-2 rounded-3xl border border-line bg-white shadow-card">
        {recs.slice(0, 15).map((a) => {
          const slot = s.slots.find((x) => x.id === a.slotId);
          return (
            <li key={a.id} className="flex items-center justify-between px-4 py-2.5 text-[0.82rem]">
              <span>
                <span className="font-semibold text-ink">{s.courses.find((c) => c.id === slot?.courseId)?.code} {slot?.kind}</span>
                <span className="block text-[0.72rem] text-ink-3">{fmtDate(a.date, { weekday: "short", day: "numeric", month: "short" })}</span>
              </span>
              <StatusBadge status={a.status} />
            </li>
          );
        })}
      </ul>
    </>
  );
}
