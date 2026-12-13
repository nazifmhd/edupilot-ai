"use client";

import { useStore } from "@/lib/store";
import { courseGrade, letterFor } from "@/lib/rules";
import { PortalTitle, Tile, useStudent } from "@/components/portal-kit";
import { Ring } from "@/components/charts";

export default function PortalGrades() {
  const ctx = useStudent();
  const s = useStore();
  if (!ctx) return null;
  const courses = s.courses.filter((c) => c.programId === ctx.student.programId);
  return (
    <>
      <PortalTitle title="Grades" back="/portal" />
      <div className="space-y-3">
        {courses.map((c) => {
          const g = courseGrade(c.id, ctx.student.id, s.assessments, s.grades);
          const letter = g.percent !== null ? letterFor(g.percent) : null;
          return (
            <Tile key={c.id}>
              <div className="flex items-center gap-3">
                <Ring value={g.percent ?? 0} label={letter?.letter ?? "—"} size={58} color={letter?.letter === "F" ? "var(--color-rose)" : "var(--color-brand)"} />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.72rem] font-bold text-ink-3">{c.code}</p>
                  <p className="truncate text-sm font-bold text-ink">{c.title}</p>
                  <p className="text-[0.76rem] text-ink-3">{g.percent !== null ? `${g.percent}% · ${letter?.label} · ${g.gradedWeight}% of course graded` : "No marks yet"}</p>
                </div>
              </div>
              <ul className="mt-3 space-y-1 border-t border-line-2 pt-2.5 text-[0.8rem]">
                {s.assessments
                  .filter((a) => a.courseId === c.id)
                  .map((a) => {
                    const gr = s.grades.find((x) => x.assessmentId === a.id && x.studentId === ctx.student.id);
                    return (
                      <li key={a.id} className="flex justify-between">
                        <span className="text-ink-2">
                          {a.title} <span className="text-ink-3">· {a.weight}%</span>
                        </span>
                        <span className="font-semibold tabular-nums">{gr ? `${gr.score}/${a.maxScore}` : "—"}</span>
                      </li>
                    );
                  })}
              </ul>
            </Tile>
          );
        })}
      </div>
    </>
  );
}
