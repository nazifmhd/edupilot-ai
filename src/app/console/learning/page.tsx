"use client";

import { useState } from "react";
import { BookOpen, CheckCircle2, FilePen, Plus } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { rubricTotal } from "@/lib/rules";
import { addDays, fmtDate, isoDate, relTime } from "@/lib/util";
import type { Submission } from "@/lib/types";
import { Guard } from "@/components/console-shell";
import { Avatar, Badge, Button, Card, CardHeader, cx, done, Drawer, EmptyState, Field, Input, Modal, PageHeader, Select, StatusBadge, Tabs, Textarea } from "@/components/ui";

export default function LearningPage() {
  return (
    <Guard perm="learning.view" what="the learning workspace">
      <Learning />
    </Guard>
  );
}

function Learning() {
  const me = useMe()!;
  const s = useStore();
  const courses = s.courses.filter((c) => me.role !== "lecturer" || c.lecturerId === me.id);
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [tab, setTab] = useState<"assignments" | "materials">("assignments");
  const [assignmentId, setAssignmentId] = useState<string | null>(null);
  const [grading, setGrading] = useState<Submission | null>(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [creating, setCreating] = useState(false);
  const [newA, setNewA] = useState({ title: "", brief: "", due: isoDate(addDays(new Date(), 14)) });
  const course = s.courses.find((c) => c.id === courseId);
  if (!course) return <EmptyState title="No courses" />;
  const manage = can(me, "learning.manage") && (me.role !== "lecturer" || course.lecturerId === me.id);
  const assignments = s.assignments.filter((a) => a.courseId === course.id).sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const resources = s.resources.filter((r) => r.courseId === course.id);
  const selected = assignments.find((a) => a.id === assignmentId);
  const subs = selected ? s.submissions.filter((x) => x.assignmentId === selected.id) : [];

  return (
    <>
      <PageHeader
        eyebrow="Learning workspace"
        title={`${course.code} · ${course.title}`}
        description="Assignments, submissions, rubric-based grading and the approved materials the Learning Assistant is allowed to cite."
        actions={
          <>
            <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="w-64" aria-label="Course">
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </Select>
            {manage && (
              <Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
                New assignment
              </Button>
            )}
          </>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "assignments", label: "Assignments", count: assignments.length },
          { value: "materials", label: "Materials", count: resources.length },
        ]}
      />

      {tab === "assignments" ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {assignments.length === 0 && <EmptyState title="No assignments yet" />}
          {assignments.map((a) => {
            const list = s.submissions.filter((x) => x.assignmentId === a.id);
            const toGrade = list.filter((x) => x.status === "Submitted" || x.status === "Late").length;
            const past = a.dueDate < isoDate(new Date());
            return (
              <Card key={a.id} as="article" className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <Badge tone={past ? "neutral" : "sky"}>{past ? "Closed" : "Open"}</Badge>
                  {toGrade > 0 && <Badge tone="coral">{toGrade} to grade</Badge>}
                </div>
                <h3 className="mt-2 font-bold text-ink">{a.title}</h3>
                <p className="mt-1 line-clamp-2 text-[0.82rem] text-ink-2">{a.brief}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[0.72rem]">
                  {(["Submitted", "Graded", "Missing"] as const).map((k) => (
                    <div key={k} className="rounded-xl bg-paper py-2">
                      <p className="text-base font-bold text-ink tabular-nums">{list.filter((x) => (k === "Submitted" ? x.status === "Submitted" || x.status === "Late" : x.status === k)).length}</p>
                      <p className="text-ink-3">{k === "Submitted" ? "Awaiting" : k}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between pt-4 text-[0.78rem] text-ink-3">
                  <span>Due {fmtDate(a.dueDate)}</span>
                  <Button size="sm" variant="secondary" onClick={() => setAssignmentId(a.id)}>
                    Submissions
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="mt-4">
          <CardHeader title="Course materials" subtitle="Only approved materials are visible to students and citable by the Learning Assistant" />
          <ul className="divide-y divide-line-2">
            {resources.map((r) => (
              <li key={r.id} className="flex items-start gap-3 px-5 py-3.5">
                <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{r.title}</p>
                  <p className="line-clamp-2 text-[0.8rem] text-ink-3">{r.body}</p>
                </div>
                {r.approved ? (
                  <Badge tone="mint">
                    <CheckCircle2 className="h-3 w-3" /> Approved
                  </Badge>
                ) : (
                  <Badge tone="amber">
                    <FilePen className="h-3 w-3" /> Draft · not citable
                  </Badge>
                )}
              </li>
            ))}
            {resources.length === 0 && <EmptyState title="No materials" />}
          </ul>
        </Card>
      )}

      <Drawer open={selected != null} onClose={() => setAssignmentId(null)} title={selected?.title ?? ""} width="max-w-xl">
        {selected && (
          <div className="space-y-4">
            <div className="rounded-xl bg-paper p-3 text-[0.8rem]">
              <p className="font-bold text-ink">Rubric · {rubricTotal(selected.rubric)} points</p>
              <ul className="mt-1 space-y-0.5 text-ink-2">
                {selected.rubric.map((r) => (
                  <li key={r.criterion} className="flex justify-between">
                    <span>{r.criterion}</span>
                    <span>{r.points}</span>
                  </li>
                ))}
              </ul>
            </div>
            <ul className="divide-y divide-line-2 rounded-2xl border border-line">
              {subs.length === 0 && <li className="p-4 text-sm text-ink-3">No submissions yet.</li>}
              {subs
                .sort((a, b) => (a.status === "Graded" ? 1 : 0) - (b.status === "Graded" ? 1 : 0))
                .map((x) => {
                  const st = s.students.find((y) => y.id === x.studentId);
                  if (!st) return null;
                  return (
                    <li key={x.id} className="flex items-center gap-3 p-3">
                      <Avatar name={`${st.firstName} ${st.lastName}`} hue={st.hue} size={30} />
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-semibold text-ink">
                          {st.firstName} {st.lastName}
                        </span>
                        <span className="block text-[0.72rem] text-ink-3">{x.submittedAt ? relTime(x.submittedAt) : "Not submitted"}</span>
                      </span>
                      {x.status === "Graded" ? <span className="text-sm font-bold tabular-nums">{x.score}/{selected.maxScore}</span> : <StatusBadge status={x.status} />}
                      {manage && (x.status === "Submitted" || x.status === "Late") && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setGrading(x);
                            setScore("");
                            setFeedback("");
                          }}
                        >
                          Grade
                        </Button>
                      )}
                    </li>
                  );
                })}
            </ul>
          </div>
        )}
      </Drawer>

      <Modal
        open={grading !== null}
        onClose={() => setGrading(null)}
        title="Grade submission"
        footer={
          <Button
            disabled={score === ""}
            onClick={() => {
              if (done(attempt(() => s.gradeSubmission(grading!.id, Number(score), feedback)), "Graded — the student can see the result")) setGrading(null);
            }}
          >
            Save grade
          </Button>
        }
      >
        {grading && (
          <div className="space-y-4">
            <div className="max-h-40 overflow-y-auto rounded-xl bg-paper p-3 text-sm text-ink-2">{grading.text || <em>No text submitted.</em>}</div>
            <Field label={`Score (0–${selected?.maxScore ?? 100})`}>{(id) => <Input id={id} type="number" min={0} max={selected?.maxScore} value={score} onChange={(e) => setScore(e.target.value)} className={cx(score !== "" && (Number(score) < 0 || Number(score) > (selected?.maxScore ?? 100)) && "border-rose")} />}</Field>
            <Field label="Feedback">{(id) => <Textarea id={id} rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} />}</Field>
          </div>
        )}
      </Modal>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New assignment"
        footer={
          <Button
            disabled={newA.title.trim().length < 3}
            onClick={() => {
              if (done(attempt(() => s.createAssignment(course.id, newA.title, newA.brief, newA.due)), "Assignment published to students")) {
                setCreating(false);
                setNewA({ title: "", brief: "", due: isoDate(addDays(new Date(), 14)) });
              }
            }}
          >
            Publish
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="Title">{(id) => <Input id={id} value={newA.title} onChange={(e) => setNewA({ ...newA, title: e.target.value })} />}</Field>
          <Field label="Brief">{(id) => <Textarea id={id} rows={3} value={newA.brief} onChange={(e) => setNewA({ ...newA, brief: e.target.value })} />}</Field>
          <Field label="Due date">{(id) => <Input id={id} type="date" value={newA.due} onChange={(e) => setNewA({ ...newA, due: e.target.value })} />}</Field>
          <p className="text-[0.78rem] text-ink-3">Default rubric: Correctness 50 · Clarity 30 · Presentation 20.</p>
        </div>
      </Modal>
    </>
  );
}
