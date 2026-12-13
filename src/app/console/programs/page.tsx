"use client";

import { useState } from "react";
import { BookOpen, CalendarRange, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { cohortSizes, seatsTaken } from "@/lib/rules";
import { fmtDate, money } from "@/lib/util";
import { Guard } from "@/components/console-shell";
import { Avatar, Badge, Card, cx, PageHeader, Progress } from "@/components/ui";

export default function ProgramsPage() {
  return (
    <Guard perm="timetable.view" what="programmes">
      <Programs />
    </Guard>
  );
}

function Programs() {
  const s = useStore();
  const [active, setActive] = useState(s.programs[0]?.id);
  const p = s.programs.find((x) => x.id === active)!;
  const sizes = cohortSizes(s.students, s.cohorts);
  const plan = s.feePlans.find((f) => f.programId === p.id);
  const courses = s.courses.filter((c) => c.programId === p.id);

  return (
    <>
      <PageHeader eyebrow="Academics" title="Programmes & courses" description="The catalogue that powers the applicant site, timetables, gradebooks and the Admissions Assistant's answers." />
      <div className="scroll-thin -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
        {s.programs.map((x) => (
          <button key={x.id} onClick={() => setActive(x.id)} className={cx("w-56 shrink-0 rounded-2xl border p-4 text-left transition", x.id === active ? "border-transparent text-white shadow-pop" : "border-line bg-white hover:border-ink-3/30")} style={x.id === active ? { background: `linear-gradient(135deg, ${x.accent}, ${x.accent}cc)` } : undefined}>
            <p className={cx("text-[0.72rem] font-bold", x.id === active ? "text-white/80" : "text-ink-3")}>
              {x.code} · {x.level}
            </p>
            <p className={cx("mt-1 text-sm leading-snug font-bold", x.id === active ? "text-white" : "text-ink")}>{x.name}</p>
            <p className={cx("mt-2 text-[0.72rem]", x.id === active ? "text-white/80" : "text-ink-3")}>
              {s.students.filter((st) => st.programId === x.id && st.status === "Active").length} students
            </p>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <div className="grid gap-4 md:grid-cols-2">
            {courses.map((c) => {
              const lecturer = s.users.find((u) => u.id === c.lecturerId)!;
              const res = s.resources.filter((r) => r.courseId === c.id);
              return (
                <Card key={c.id} as="article" className="overflow-hidden">
                  <div className="h-1.5" style={{ background: p.accent }} />
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[0.75rem] font-bold text-ink-3">{c.code}</p>
                        <h3 className="text-[1.02rem] font-bold text-ink">{c.title}</h3>
                      </div>
                      <Badge tone="brand">{c.credits} credits</Badge>
                    </div>
                    <p className="mt-2 text-sm text-ink-2">{c.summary}</p>
                    <div className="mt-3 flex items-center gap-2 text-[0.8rem] text-ink-2">
                      <Avatar name={lecturer.name} hue={lecturer.hue} size={24} /> {lecturer.name}
                    </div>
                    <ol className="mt-4 space-y-1">
                      {c.modules.slice(0, 5).map((m) => (
                        <li key={m.title} className="flex gap-2 text-[0.8rem]">
                          <span className="w-12 shrink-0 font-semibold text-ink-3">Wk {m.week}</span>
                          <span className="text-ink-2">{m.title}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-4 flex gap-2 border-t border-line-2 pt-3 text-[0.75rem] text-ink-3">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" /> {res.filter((r) => r.approved).length} approved materials
                      </span>
                      {res.some((r) => !r.approved) && <Badge tone="amber">{res.filter((r) => !r.approved).length} draft</Badge>}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">{p.name}</h2>
            <p className="mt-1 text-[0.82rem] text-ink-2">{p.summary}</p>
            <dl className="mt-4 space-y-2 text-sm">
              {[
                ["Faculty", p.faculty],
                ["Mode", p.mode],
                ["Duration", `${p.durationMonths} months`],
                ["Minimum entry", `${p.minGrade}% average`],
                ["Tuition", plan ? `${money(plan.tuition)} / yr` : "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-ink-3">{k}</dt>
                  <dd className="font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4">
              <div className="flex justify-between text-[0.78rem]">
                <span className="font-semibold text-ink">Seats</span>
                <span className="text-ink-3">
                  {seatsTaken(s, p.id)}/{p.seats}
                </span>
              </div>
              <Progress className="mt-1" value={(seatsTaken(s, p.id) / p.seats) * 100} />
            </div>
          </Card>
          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <CalendarRange className="h-4 w-4 text-brand" /> Cohorts
            </h2>
            <ul className="mt-3 space-y-2">
              {s.cohorts
                .filter((c) => c.programId === p.id)
                .map((c) => (
                  <li key={c.id} className="rounded-xl bg-paper p-3 text-sm">
                    <p className="font-semibold text-ink">{c.name}</p>
                    <p className="mt-0.5 flex items-center gap-3 text-[0.75rem] text-ink-3">
                      <span>Starts {fmtDate(c.startDate)}</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" /> {sizes.get(c.id) ?? 0}
                      </span>
                    </p>
                    <p className="text-[0.75rem] text-ink-3">Advisor: {s.users.find((u) => u.id === c.advisorId)?.name}</p>
                  </li>
                ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
