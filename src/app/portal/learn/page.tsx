"use client";

import { useState } from "react";
import { BookOpen, FileText, PlayCircle, Presentation } from "lucide-react";
import { useStore } from "@/lib/store";
import { PortalTitle, useStudent } from "@/components/portal-kit";
import { Assistant } from "@/components/assistant";
import { cx, Drawer } from "@/components/ui";
import type { LearningResource } from "@/lib/types";

const KIND_ICON = { Notes: FileText, Slides: Presentation, Reading: BookOpen, Video: PlayCircle };

export default function PortalLearn() {
  const ctx = useStudent();
  const s = useStore();
  const courses = s.courses.filter((c) => c.programId === ctx?.student.programId);
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [open, setOpen] = useState<LearningResource | null>(null);
  if (!ctx) return null;
  const course = courses.find((c) => c.id === courseId) ?? courses[0];
  if (!course) return null;
  const resources = s.resources.filter((r) => r.courseId === course.id && r.approved);

  return (
    <>
      <PortalTitle title="Learn" />
      <div className="scroll-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {courses.map((c) => (
          <button key={c.id} onClick={() => setCourseId(c.id)} className={cx("shrink-0 rounded-full border px-3.5 py-1.5 text-[0.8rem] font-bold transition", c.id === course.id ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-2")}>
            {c.code}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-3xl border border-line bg-white shadow-card">
        <div className="h-[31rem]">
          <Assistant agent="learning" opts={{ courseId: course.id }} title="Learning Assistant" subtitle={`${course.code} · cites approved notes only`} className="h-full" placeholder={`Ask about ${course.title}…`} />
        </div>
      </div>

      <h2 className="mt-6 mb-2 text-[0.78rem] font-bold tracking-wide text-ink-3 uppercase">Course materials</h2>
      {resources.length === 0 ? (
        <p className="text-sm text-ink-3">No approved materials yet.</p>
      ) : (
        <ul className="space-y-2">
          {resources.map((r) => {
            const Icon = KIND_ICON[r.kind];
            return (
              <li key={r.id}>
                <button onClick={() => setOpen(r)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left shadow-card">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{r.title}</span>
                    <span className="text-[0.72rem] text-ink-3">{r.kind}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.title ?? ""}>
        <p className="text-sm leading-relaxed text-ink-2">{open?.body}</p>
      </Drawer>
    </>
  );
}
