"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { AlertTriangle, ArrowLeft, Check, Lock, Mail, Phone, ShieldAlert, X } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { attendanceRate, courseGrade, invoiceBalance, invoiceStatus, letterFor, progressSnapshot } from "@/lib/rules";
import { fmtDate, money, relTime } from "@/lib/util";
import type { Student } from "@/lib/types";
import { Guard } from "@/components/console-shell";
import { Assistant } from "@/components/assistant";
import { Avatar, Badge, Button, Callout, Card, CardHeader, cx, done, EmptyState, Progress, StatusBadge, Table, Tabs, Td, Th } from "@/components/ui";
import { Ring } from "@/components/charts";

type Tab = "overview" | "attendance" | "grades" | "fees" | "support" | "progress";

export default function StudentPage() {
  return (
    <Guard perm="students.view" what="student records">
      <Suspense>
        <StudentRecord />
      </Suspense>
    </Guard>
  );
}

function StudentRecord() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const me = useMe()!;
  const s = useStore();
  const st = s.students.find((x) => x.id === id);
  if (!st) return <EmptyState title="Student not found" body="The record may have been removed by a demo reset." action={<Link href="/console/students"><Button variant="secondary">All students</Button></Link>} />;

  const tabs: { value: Tab; label: string; show: boolean }[] = [
    { value: "overview", label: "Overview", show: true },
    { value: "attendance", label: "Attendance", show: can(me, "attendance.view") },
    { value: "grades", label: "Grades", show: can(me, "grades.view") },
    { value: "fees", label: "Fees", show: can(me, "finance.view") },
    { value: "support", label: "Support", show: can(me, "support.view") },
    { value: "progress", label: "Progress", show: can(me, "grades.view") || me.role === "counsellor" },
  ];
  const visible = tabs.filter((t) => t.show);
  const requested = (params.get("tab") as Tab) ?? "overview";
  const tab = visible.some((t) => t.value === requested) ? requested : "overview";
  const program = s.programs.find((p) => p.id === st.programId)!;
  const cohort = s.cohorts.find((c) => c.id === st.cohortId)!;
  const snap = progressSnapshot(s, st.id);

  return (
    <>
      <Link href="/console/students" className="mb-4 inline-flex items-center gap-1.5 text-[0.82rem] font-semibold text-ink-3 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Students
      </Link>
      <Card className="overflow-hidden">
        <div className="h-20" style={{ background: `linear-gradient(110deg, ${program.accent}, ${program.accent}66 60%, transparent)` }} />
        <div className="-mt-10 flex flex-col gap-4 px-6 pb-5 md:flex-row md:items-end">
          <Avatar name={`${st.firstName} ${st.lastName}`} hue={st.hue} size={84} className="ring-4 ring-white" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-semibold text-ink">
                {st.firstName} {st.lastName}
              </h1>
              <StatusBadge status={st.status} />
              {snap.risk !== "low" && <StatusBadge status={snap.risk} className="capitalize" />}
            </div>
            <p className="mt-1 text-sm text-ink-3">
              {st.studentNo} · {program.name} · {cohort.name}
            </p>
          </div>
          <div className="flex gap-5">
            <Mini label="Attendance" value={`${snap.attendance}%`} bad={snap.attendance < 80} />
            <Mini label="Average" value={snap.average !== null ? `${snap.average}%` : "—"} bad={snap.average !== null && snap.average < 50} />
            <Mini label="Missing work" value={String(snap.missing)} bad={snap.missing > 0} />
          </div>
        </div>
        <div className="border-t border-line-2 px-4 py-2.5">
          <Tabs value={tab} onChange={(v) => router.replace(`/console/students/${st.id}?tab=${v}`, { scroll: false })} items={visible.map((t) => ({ value: t.value, label: t.label }))} />
        </div>
      </Card>

      <div className="mt-5">
        {tab === "overview" && <Overview st={st} />}
        {tab === "attendance" && <AttendanceTab st={st} />}
        {tab === "grades" && <GradesTab st={st} />}
        {tab === "fees" && <FeesTab st={st} />}
        {tab === "support" && <SupportTab st={st} />}
        {tab === "progress" && <ProgressTab st={st} />}
      </div>
    </>
  );
}

function Mini({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <div className="text-right">
      <p className="text-[0.7rem] font-semibold text-ink-3">{label}</p>
      <p className={cx("font-display text-2xl font-semibold tabular-nums", bad ? "text-rose" : "text-ink")}>{value}</p>
    </div>
  );
}

function Overview({ st }: { st: Student }) {
  const s = useStore();
  const guardians = s.guardians.filter((g) => st.guardianIds.includes(g.id));
  const enrollments = s.enrollments.filter((e) => e.studentId === st.id);
  const advisor = s.users.find((u) => u.id === s.cohorts.find((c) => c.id === st.cohortId)?.advisorId);
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="p-5">
        <h2 className="text-sm font-bold text-ink">Profile</h2>
        <dl className="mt-3 space-y-2 text-sm">
          {[
            ["Email", st.email],
            ["Phone", st.phone],
            ["Date of birth", fmtDate(st.dob)],
            ["Enrolled", fmtDate(st.enrolledAt)],
            ["Scholarship", st.scholarship ? `${st.scholarship}%` : "None"],
            ["Academic advisor", advisor?.name ?? "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className="text-ink-3">{k}</dt>
              <dd className="truncate text-right font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card className="p-5">
        <h2 className="text-sm font-bold text-ink">Guardians &amp; sponsors</h2>
        {guardians.length === 0 ? (
          <p className="mt-3 text-sm text-ink-3">No guardian linked (adult learner).</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {guardians.map((g) => (
              <li key={g.id} className="rounded-xl bg-paper p-3 text-sm">
                <p className="font-semibold text-ink">
                  {g.firstName} {g.lastName} <span className="font-normal text-ink-3">· {g.relation}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[0.8rem] text-ink-2">
                  <Mail className="h-3.5 w-3.5" /> {g.email}
                </p>
                <p className="flex items-center gap-1.5 text-[0.8rem] text-ink-2">
                  <Phone className="h-3.5 w-3.5" /> {g.phone}
                </p>
                <Badge tone={g.notify ? "mint" : "neutral"} className="mt-2">
                  {g.notify ? "Receives absence alerts" : "Alerts off"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="p-5">
        <h2 className="text-sm font-bold text-ink">Enrolment &amp; academic history</h2>
        <ul className="mt-3 space-y-2">
          {enrollments.map((e) => (
            <li key={e.id} className="rounded-xl border border-line p-3 text-sm">
              <p className="font-semibold text-ink">{s.cohorts.find((c) => c.id === e.cohortId)?.name}</p>
              <p className="text-[0.78rem] text-ink-3">
                Started {fmtDate(e.startDate)} · <StatusBadge status={e.status} />
              </p>
            </li>
          ))}
        </ul>
        <ol className="mt-4 space-y-2 border-l border-line pl-4">
          {st.history.map((h, i) => (
            <li key={i} className="relative text-[0.82rem]">
              <span className="absolute top-1.5 -left-[1.3rem] h-2 w-2 rounded-full bg-coral" />
              <b className="text-ink">{h.year}</b> <span className="text-ink-2">{h.detail}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

function AttendanceTab({ st }: { st: Student }) {
  const s = useStore();
  const recs = s.attendance.filter((a) => a.studentId === st.id).sort((a, b) => b.date.localeCompare(a.date));
  const courses = s.courses.filter((c) => c.programId === st.programId);
  return (
    <div className="grid gap-5 lg:grid-cols-[22rem_1fr]">
      <Card className="p-5">
        <h2 className="text-sm font-bold text-ink">By course</h2>
        <ul className="mt-4 space-y-3">
          {courses.map((c) => {
            const ids = s.slots.filter((x) => x.courseId === c.id).map((x) => x.id);
            const r = recs.filter((a) => ids.includes(a.slotId));
            const rate = attendanceRate(r);
            return (
              <li key={c.id}>
                <div className="flex justify-between text-[0.82rem]">
                  <span className="font-semibold text-ink">{c.code}</span>
                  <span className={cx("font-bold tabular-nums", rate < 75 ? "text-rose" : rate < 85 ? "text-amber" : "text-ink")}>{r.length ? `${rate}%` : "—"}</span>
                </div>
                <Progress className="mt-1" value={r.length ? rate : 0} tone={rate < 75 ? "rose" : rate < 85 ? "amber" : "mint"} />
              </li>
            );
          })}
        </ul>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title="Recent sessions" subtitle={`${recs.length} records`} />
        {recs.length === 0 ? (
          <EmptyState title="No attendance yet" body="Registers appear once classes start." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Session</Th>
                <Th>Status</Th>
                <Th>Reason</Th>
              </tr>
            </thead>
            <tbody>
              {recs.slice(0, 25).map((a) => {
                const slot = s.slots.find((x) => x.id === a.slotId);
                const course = s.courses.find((c) => c.id === slot?.courseId);
                return (
                  <tr key={a.id}>
                    <Td>{fmtDate(a.date, { weekday: "short", day: "numeric", month: "short" })}</Td>
                    <Td>
                      {course?.code} {slot?.kind}
                    </Td>
                    <Td>
                      <StatusBadge status={a.status} />
                    </Td>
                    <Td className="text-ink-3">{a.reason || "—"}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function GradesTab({ st }: { st: Student }) {
  const s = useStore();
  const courses = s.courses.filter((c) => c.programId === st.programId);
  const subs = s.submissions.filter((x) => x.studentId === st.id);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {courses.map((c) => {
        const g = courseGrade(c.id, st.id, s.assessments, s.grades);
        const letter = g.percent !== null ? letterFor(g.percent) : null;
        return (
          <Card key={c.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[0.75rem] font-bold text-ink-3">{c.code}</p>
                <h3 className="font-bold text-ink">{c.title}</h3>
              </div>
              <Ring value={g.percent ?? 0} label={letter?.letter ?? "—"} color={letter?.letter === "F" ? "var(--color-rose)" : letter?.letter === "D" ? "var(--color-amber)" : "var(--color-brand)"} />
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {s.assessments
                .filter((a) => a.courseId === c.id)
                .map((a) => {
                  const gr = s.grades.find((x) => x.assessmentId === a.id && x.studentId === st.id);
                  return (
                    <li key={a.id} className="flex justify-between gap-3">
                      <span className="text-ink-2">
                        {a.title} <span className="text-ink-3">({a.weight}%)</span>
                      </span>
                      <span className="font-semibold tabular-nums">{gr ? `${gr.score}/${a.maxScore}` : "—"}</span>
                    </li>
                  );
                })}
              {s.assignments
                .filter((a) => a.courseId === c.id)
                .map((a) => {
                  const sub = subs.find((x) => x.assignmentId === a.id);
                  return (
                    <li key={a.id} className="flex justify-between gap-3">
                      <span className="text-ink-2">{a.title}</span>
                      {sub ? <StatusBadge status={sub.status} /> : <span className="text-ink-3">not due</span>}
                    </li>
                  );
                })}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

function FeesTab({ st }: { st: Student }) {
  const s = useStore();
  const invoices = s.invoices.filter((i) => i.studentId === st.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Invoices" subtitle={st.scholarship ? `${st.scholarship}% scholarship applied to tuition` : undefined} action={<Link href="/console/finance" className="text-[0.8rem] font-semibold text-brand">Finance →</Link>} />
      <Table>
        <thead>
          <tr>
            <Th>Invoice</Th>
            <Th>Due</Th>
            <Th>Amount</Th>
            <Th>Balance</Th>
            <Th>Status</Th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((i) => (
            <tr key={i.id}>
              <Td>
                <span className="font-semibold text-ink">{i.number}</span>
                <span className="block text-[0.74rem] text-ink-3">{i.label}</span>
              </Td>
              <Td>{fmtDate(i.dueDate)}</Td>
              <Td className="tabular-nums">{money(i.amount - i.discount)}</Td>
              <Td className="font-semibold tabular-nums">{money(invoiceBalance(i, s.payments))}</Td>
              <Td>
                <StatusBadge status={invoiceStatus(i, s.payments)} />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function SupportTab({ st }: { st: Student }) {
  const s = useStore();
  const me = useMe()!;
  const cases = s.cases.filter((c) => c.studentId === st.id);
  const restricted = cases.filter((c) => c.confidential && !can(me, "support.confidential"));
  const log = s.log;
  useEffect(() => {
    if (restricted.length) log("support.restricted_view", "support_case", `${me.name} saw ${restricted.length} restricted case(s) on ${st.studentNo}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Card>
      <CardHeader title="Support cases" action={<Link href="/console/support" className="text-[0.8rem] font-semibold text-brand">All cases →</Link>} />
      {cases.length === 0 ? (
        <EmptyState title="No support cases" />
      ) : (
        <ul className="divide-y divide-line-2">
          {cases.map((c) =>
            c.confidential && !can(me, "support.confidential") ? (
              <li key={c.id} className="flex items-center gap-3 px-5 py-3.5 text-sm">
                <Lock className="h-4 w-4 text-ink-3" />
                <span className="flex-1 text-ink-3">Restricted wellbeing record · visible to student support only</span>
                <StatusBadge status={c.status} />
              </li>
            ) : (
              <li key={c.id} className="flex items-center gap-3 px-5 py-3.5 text-sm">
                {c.confidential && <ShieldAlert className="h-4 w-4 text-violet" />}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">
                    {c.ref} · {c.subject}
                  </p>
                  <p className="text-[0.76rem] text-ink-3">
                    {c.category} · updated {relTime(c.updatedAt)}
                  </p>
                </div>
                <StatusBadge status={c.priority} />
                <StatusBadge status={c.status} />
              </li>
            ),
          )}
        </ul>
      )}
    </Card>
  );
}

function ProgressTab({ st }: { st: Student }) {
  const s = useStore();
  const snap = progressSnapshot(s, st.id);
  const courses = s.courses.filter((c) => c.programId === st.programId);
  const runs = s.aiRuns.filter((r) => r.agent === "progress" && r.subject === st.id);
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-bold text-ink">Rule-based progress check</h2>
            <StatusBadge status={snap.risk} />
            <span className="text-[0.76rem] text-ink-3">Risk level is calculated in code from attendance, marks and submissions — the AI explains it but cannot change it.</span>
          </div>
          {snap.flags.length > 0 ? (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {snap.flags.map((f) => (
                <li key={f} className="flex items-center gap-2 rounded-xl border border-rose/20 bg-rose-soft/40 px-3 py-2 text-sm font-medium text-ink">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose" /> {f}
                </li>
              ))}
            </ul>
          ) : (
            <Callout tone="mint" className="mt-4" title="On track">
              No attendance, grade or submission flags.
            </Callout>
          )}
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Course breakdown" />
          <Table>
            <thead>
              <tr>
                <Th>Course</Th>
                <Th>Attendance</Th>
                <Th>Grade so far</Th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => {
                const ids = s.slots.filter((x) => x.courseId === c.id).map((x) => x.id);
                const rate = attendanceRate(s.attendance.filter((a) => a.studentId === st.id && ids.includes(a.slotId)));
                const g = courseGrade(c.id, st.id, s.assessments, s.grades);
                return (
                  <tr key={c.id}>
                    <Td className="font-semibold">
                      {c.code} <span className="font-normal text-ink-3">{c.title}</span>
                    </Td>
                    <Td className={cx("tabular-nums", rate < 75 && "font-semibold text-rose")}>{rate}%</Td>
                    <Td className={cx("tabular-nums", g.percent !== null && g.percent < 50 && "font-semibold text-rose")}>{g.percent !== null ? `${g.percent}% (${letterFor(g.percent).letter})` : "—"}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
        {runs.length > 0 && (
          <Card>
            <CardHeader title="Intervention decisions" subtitle="AI recommendations and the staff decision on each" />
            <ul className="divide-y divide-line-2">
              {runs.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 flex-1 truncate text-ink-2">{r.output.interventions?.[0] ?? r.output.answer}</span>
                  <span className="text-[0.74rem] text-ink-3">{relTime(r.createdAt)}</span>
                  {r.approval === "pending" ? <Badge tone="violet">Awaiting approval</Badge> : r.approval === "approved" ? <Badge tone="mint">Approved</Badge> : <Badge>Dismissed</Badge>}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      <Card className="flex h-[42rem] flex-col overflow-hidden xl:sticky xl:top-20">
        <Assistant
          agent="progress"
          opts={{ studentId: st.id, subject: st.id }}
          title="Academic Progress Assistant"
          subtitle={`${st.firstName} ${st.lastName}`}
          className="h-full"
          renderExtra={(o, runId) => <InterventionBox runId={runId} interventions={o.interventions ?? []} risk={o.risk} />}
        />
      </Card>
    </div>
  );
}

function InterventionBox({ runId, interventions, risk }: { runId: string; interventions: string[]; risk?: string }) {
  const run = useStore((s) => s.aiRuns.find((r) => r.id === runId));
  const resolve = useStore((s) => s.resolveRun);
  const me = useMe();
  if (!interventions.length) return null;
  return (
    <div className="mt-3 rounded-xl border border-violet/20 bg-violet-soft/40 p-3">
      <div className="flex items-center justify-between">
        <p className="text-[0.72rem] font-bold tracking-wide text-violet uppercase">Suggested interventions</p>
        {risk && <StatusBadge status={risk} />}
      </div>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.82rem] text-ink-2">
        {interventions.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      {run?.approval === "pending" && can(me, "ai.approve") && (
        <div className="mt-3 flex gap-2">
          <Button size="sm" icon={<Check className="h-3.5 w-3.5" />} onClick={() => done(attempt(() => resolve(runId, "approved")), "Intervention plan approved and logged")}>
            Approve plan
          </Button>
          <Button size="sm" variant="secondary" icon={<X className="h-3.5 w-3.5" />} onClick={() => done(attempt(() => resolve(runId, "dismissed")), "Recommendation dismissed")}>
            Dismiss
          </Button>
        </div>
      )}
    </div>
  );
}
