"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Send } from "lucide-react";
import { attempt, useStore } from "@/lib/store";
import { fmtDate, isoDate } from "@/lib/util";
import type { Assignment } from "@/lib/types";
import { PortalTitle, useStudent } from "@/components/portal-kit";
import { Badge, Button, done, Drawer, StatusBadge, Tabs, Textarea } from "@/components/ui";

export default function PortalAssignments() {
  const ctx = useStudent();
  const s = useStore();
  const [tab, setTab] = useState<"todo" | "done">("todo");
  const [open, setOpen] = useState<Assignment | null>(null);
  const [text, setText] = useState("");
  if (!ctx) return null;
  const { student } = ctx;
  const courses = s.courses.filter((c) => c.programId === student.programId);
  const today = isoDate(new Date());
  const items = s.assignments
    .filter((a) => courses.some((c) => c.id === a.courseId))
    .map((a) => ({ a, sub: s.submissions.find((x) => x.assignmentId === a.id && x.studentId === student.id), course: courses.find((c) => c.id === a.courseId)! }));
  const todo = items.filter((x) => !x.sub || x.sub.status === "Missing").sort((x, y) => x.a.dueDate.localeCompare(y.a.dueDate));
  const finished = items.filter((x) => x.sub && x.sub.status !== "Missing").sort((x, y) => y.a.dueDate.localeCompare(x.a.dueDate));
  const list = tab === "todo" ? todo : finished;
  const current = open ? items.find((x) => x.a.id === open.id) : null;

  return (
    <>
      <PortalTitle title="Tasks" />
      <Tabs
        value={tab}
        onChange={setTab}
        className="w-full"
        items={[
          { value: "todo", label: "To do", count: todo.length },
          { value: "done", label: "Submitted", count: finished.length },
        ]}
      />
      <ul className="mt-4 space-y-2.5">
        {list.length === 0 && <p className="py-8 text-center text-sm text-ink-3">{tab === "todo" ? "All caught up 🎉" : "Nothing submitted yet."}</p>}
        {list.map(({ a, sub, course }) => {
          const overdue = a.dueDate < today && (!sub || sub.status === "Missing");
          return (
            <li key={a.id}>
              <button
                onClick={() => {
                  setOpen(a);
                  setText(sub?.text ?? "");
                }}
                className="w-full rounded-2xl border border-line bg-white p-4 text-left shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-paper-2 px-1.5 py-0.5 text-[0.68rem] font-bold text-ink-2">{course.code}</span>
                  {sub ? <StatusBadge status={sub.status} /> : overdue ? <Badge tone="rose">Overdue</Badge> : <Badge tone="sky">Open</Badge>}
                </div>
                <p className="mt-1.5 text-[0.92rem] font-bold text-ink">{a.title}</p>
                <p className="mt-1 flex items-center gap-1 text-[0.76rem] text-ink-3">
                  <Clock className="h-3.5 w-3.5" /> Due {fmtDate(a.dueDate, { weekday: "short", day: "numeric", month: "short" })}
                  {sub?.status === "Graded" && (
                    <span className="ml-auto font-bold text-mint">
                      {sub.score}/{a.maxScore}
                    </span>
                  )}
                </p>
              </button>
            </li>
          );
        })}
      </ul>

      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.title ?? ""}>
        {current && (
          <div className="space-y-4 text-sm">
            <p className="text-ink-2">{current.a.brief}</p>
            <div className="rounded-2xl bg-paper p-3">
              <p className="text-[0.72rem] font-bold tracking-wide text-ink-3 uppercase">Rubric · {current.a.maxScore} points</p>
              <ul className="mt-1.5 space-y-1">
                {current.a.rubric.map((r) => (
                  <li key={r.criterion} className="flex justify-between">
                    <span>{r.criterion}</span>
                    <span className="font-semibold">{r.points}</span>
                  </li>
                ))}
              </ul>
            </div>
            {current.sub?.status === "Graded" ? (
              <div className="rounded-2xl border border-mint/25 bg-mint-soft/50 p-3">
                <p className="flex items-center gap-1.5 font-bold text-ink">
                  <CheckCircle2 className="h-4 w-4 text-mint" /> {current.sub.score}/{current.a.maxScore}
                </p>
                {current.sub.feedback && <p className="mt-1 text-ink-2">{current.sub.feedback}</p>}
              </div>
            ) : (
              <>
                <Textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your answer or paste a link to your work…" aria-label="Your submission" />
                <Button
                  className="w-full"
                  icon={<Send className="h-4 w-4" />}
                  disabled={text.trim().length < 10}
                  onClick={() => {
                    if (done(attempt(() => s.submitAssignment(current.a.id, text)), "Submitted — your lecturer has been notified")) setOpen(null);
                  }}
                >
                  {current.sub ? "Resubmit" : "Submit"}
                </Button>
              </>
            )}
          </div>
        )}
      </Drawer>
    </>
  );
}
