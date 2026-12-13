"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Calculator, Download, Save } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { courseGrade, GRADE_BANDS, letterFor, progressSnapshot } from "@/lib/rules";
import { download, fmtDate, isoDate, toCsv } from "@/lib/util";
import { Guard } from "@/components/console-shell";
import { Avatar, Badge, Button, Card, cx, done, EmptyState, Input, PageHeader, Select, Stat, StatusBadge, Table, Td, Th } from "@/components/ui";
import { Bars } from "@/components/charts";

export default function AssessmentsPage() {
  return (
    <Guard perm="grades.view" what="assessments">
      <Gradebook />
    </Guard>
  );
}

function Gradebook() {
  const me = useMe()!;
  const s = useStore();
  const courses = s.courses.filter((c) => me.role !== "lecturer" || c.lecturerId === me.id);
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const course = s.courses.find((c) => c.id === courseId);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const today = isoDate(new Date());
  const roster = useMemo(
    () => (course ? s.students.filter((st) => st.programId === course.programId && st.status === "Active" && (s.cohorts.find((c) => c.id === st.cohortId)?.startDate ?? "") <= today).sort((a, b) => a.lastName.localeCompare(b.lastName)) : []),
    [course, s.students, s.cohorts, today],
  );
  const assessments = s.assessments.filter((a) => a.courseId === courseId).sort((a, b) => a.date.localeCompare(b.date));
  const canRecord = can(me, "grades.record") && (me.role !== "lecturer" || course?.lecturerId === me.id);

  if (!course) return <EmptyState title="No courses assigned" />;

  const rows = roster.map((st) => {
    const g = courseGrade(course.id, st.id, s.assessments, s.grades);
    return { st, g, letter: g.percent !== null ? letterFor(g.percent) : null, snap: progressSnapshot(s, st.id) };
  });
  const missingMarks = assessments.filter((a) => a.date <= today).reduce((n, a) => n + roster.filter((st) => !s.grades.some((g) => g.assessmentId === a.id && g.studentId === st.id)).length, 0);
  const avgPct = rows.filter((r) => r.g.percent !== null);
  const mean = avgPct.length ? Math.round((avgPct.reduce((t, r) => t + r.g.percent!, 0) / avgPct.length) * 10) / 10 : null;
  const dist = GRADE_BANDS.map((b) => ({ label: b.letter, value: rows.filter((r) => r.letter?.letter === b.letter).length, color: b.letter === "F" ? "var(--color-rose)" : b.letter === "D" ? "var(--color-amber)" : undefined }));

  const startEdit = (aid: string) => {
    setEditing(aid);
    setDraft(Object.fromEntries(roster.map((st) => [st.id, String(s.grades.find((g) => g.assessmentId === aid && g.studentId === st.id)?.score ?? "")])));
  };
  const saveEdit = () => {
    const a = assessments.find((x) => x.id === editing)!;
    const entries = Object.entries(draft)
      .filter(([, v]) => v.trim() !== "")
      .map(([studentId, v]) => ({ studentId, score: Number(v) }));
    if (done(attempt(() => s.saveGrades(a.id, entries)), `${entries.length} marks saved for ${a.title} — course grades recalculated`)) setEditing(null);
  };
  const exportCsv = () =>
    download(
      `${course.code}-gradebook.csv`,
      toCsv(rows.map(({ st, g, letter }) => ({ student_no: st.studentNo, name: `${st.firstName} ${st.lastName}`, ...Object.fromEntries(assessments.map((a) => [a.title, s.grades.find((x) => x.assessmentId === a.id && x.studentId === st.id)?.score ?? ""])), course_percent: g.percent ?? "", grade: letter?.letter ?? "" }))),
    );

  return (
    <>
      <PageHeader
        eyebrow="Academics"
        title="Assessments & gradebook"
        description="Marks are entered by lecturers. Weighted course grades and grade bands are calculated in code — the AI never changes a mark."
        actions={
          <>
            <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="w-72" aria-label="Course">
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </Select>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
              CSV
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Students" value={roster.length} />
        <Stat label="Course average" value={mean !== null ? `${mean}%` : "—"} tone="violet" icon={<Calculator className="h-4 w-4" />} />
        <Stat label="Marks outstanding" value={missingMarks} tone={missingMarks ? "coral" : "mint"} hint="past assessments" />
        <Stat label="Flagged for intervention" value={rows.filter((r) => r.snap.risk !== "low").length} tone="rose" icon={<AlertTriangle className="h-4 w-4" />} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="overflow-hidden">
          <Table>
            <thead>
              <tr>
                <Th className="sticky left-0 z-10 bg-white">Student</Th>
                {assessments.map((a) => (
                  <Th key={a.id} className="min-w-32">
                    <div className="flex flex-col gap-1">
                      <span>{a.title}</span>
                      <span className="font-normal normal-case text-ink-3">
                        {a.weight}% · /{a.maxScore} · {fmtDate(a.date, { day: "numeric", month: "short" })}
                      </span>
                      {canRecord && a.date <= today && (editing === a.id ? (
                        <span className="flex gap-1">
                          <Button size="sm" className="h-7 px-2" icon={<Save className="h-3 w-3" />} onClick={saveEdit}>
                            Save
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEditing(null)}>
                            Cancel
                          </Button>
                        </span>
                      ) : (
                        <button className="self-start text-[0.72rem] font-semibold normal-case text-brand hover:underline" onClick={() => startEdit(a.id)}>
                          Enter marks
                        </button>
                      ))}
                    </div>
                  </Th>
                ))}
                <Th>Course %</Th>
                <Th>Grade</Th>
                <Th>Flags</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ st, g, letter, snap }) => (
                <tr key={st.id} className="hover:bg-paper/50">
                  <Td className="sticky left-0 z-10 bg-white">
                    <Link href={`/console/students/${st.id}?tab=grades`} className="flex items-center gap-2 font-semibold text-ink hover:text-brand">
                      <Avatar name={`${st.firstName} ${st.lastName}`} hue={st.hue} size={28} />
                      <span className="whitespace-nowrap">
                        {st.firstName} {st.lastName}
                      </span>
                    </Link>
                  </Td>
                  {assessments.map((a) => {
                    const grade = s.grades.find((x) => x.assessmentId === a.id && x.studentId === st.id);
                    const due = a.date <= today;
                    if (editing === a.id)
                      return (
                        <Td key={a.id}>
                          <Input
                            type="number"
                            min={0}
                            max={a.maxScore}
                            value={draft[st.id] ?? ""}
                            onChange={(e) => setDraft((d) => ({ ...d, [st.id]: e.target.value }))}
                            className={cx("h-8 w-20 text-sm", draft[st.id] !== "" && (Number(draft[st.id]) < 0 || Number(draft[st.id]) > a.maxScore) && "border-rose ring-2 ring-rose/20")}
                            aria-label={`${a.title} mark for ${st.firstName}`}
                          />
                        </Td>
                      );
                    return (
                      <Td key={a.id} className="tabular-nums">
                        {grade ? (
                          <span className={cx((grade.score / a.maxScore) * 100 < 50 && "font-semibold text-rose")}>{grade.score}</span>
                        ) : due ? (
                          <Badge tone="coral">Missing</Badge>
                        ) : (
                          <span className="text-ink-3">—</span>
                        )}
                      </Td>
                    );
                  })}
                  <Td className="font-bold tabular-nums">{g.percent !== null ? `${g.percent}%` : "—"}</Td>
                  <Td>{letter ? <Badge tone={letter.letter === "F" ? "rose" : letter.letter === "D" ? "amber" : letter.letter === "A" ? "mint" : "brand"}>{letter.letter} · {letter.label}</Badge> : "—"}</Td>
                  <Td>
                    {snap.risk === "low" ? (
                      <span className="text-ink-3">—</span>
                    ) : (
                      <Link href={`/console/students/${st.id}?tab=progress`} title={snap.flags.join("\n")}>
                        <StatusBadge status={snap.risk} />
                      </Link>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">Grade distribution</h2>
            <div className="mt-4">
              <Bars data={dist} height={150} />
            </div>
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">Grade bands</h2>
            <ul className="mt-3 space-y-1.5 text-sm">
              {GRADE_BANDS.map((b) => (
                <li key={b.letter} className="flex justify-between">
                  <span>
                    <b>{b.letter}</b> · {b.label}
                  </span>
                  <span className="text-ink-3">≥ {b.min}%</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[0.76rem] text-ink-3">Weights are re-normalised over graded assessments so a partial term still shows a fair percentage.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
