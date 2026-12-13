"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { AlertTriangle, ArrowRight, CalendarDays, ClipboardCheck, GraduationCap, HeartHandshake, Sparkles, Users, Wallet } from "lucide-react";
import { useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { atRisk, attendanceByWeek, feeSummary, funnel } from "@/lib/metrics";
import { cohortSizes, timetableConflicts } from "@/lib/rules";
import { DAYS, hhmm, money, relTime } from "@/lib/util";
import { Guard } from "@/components/console-shell";
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { Donut, Funnel, Trend } from "@/components/charts";

export default function Dashboard() {
  return (
    <Guard perm="dashboard.view" what="the dashboard">
      <DashboardInner />
    </Guard>
  );
}

function DashboardInner() {
  const me = useMe()!;
  const s = useStore();
  const log = useStore((x) => x.log);
  useEffect(() => log("dashboard.view", "dashboard", `${me.name} opened the dashboard`), [log, me.name]);

  const f = useMemo(() => funnel(s), [s]);
  const weeks = useMemo(() => attendanceByWeek(s), [s]);
  const fees = useMemo(() => feeSummary(s), [s]);
  const risk = useMemo(() => atRisk(s), [s]);
  const conflicts = useMemo(() => timetableConflicts(s.slots, s.rooms, cohortSizes(s.students, s.cohorts)), [s]);
  const active = s.students.filter((x) => x.status === "Active").length;
  const openCases = s.cases.filter((c) => c.status !== "Resolved").length;
  const todayIdx = (new Date().getDay() + 6) % 7;
  const today = todayIdx < 5 ? s.slots.filter((x) => x.day === todayIdx && (me.role !== "lecturer" || x.lecturerId === me.id)).sort((a, b) => a.start - b.start) : [];
  const pendingApps = s.applications.filter((a) => a.status === "Submitted" || a.status === "Under review");
  const hour = new Date().getHours();

  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        title={`Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${me.name.replace(/^Dr\.\s*/, "").split(" ")[0]}`}
        description={`Here's how ${s.settings.institution} is doing today.`}
        actions={
          can(me, "reports.view") ? (
            <Link href="/console/reports">
              <Button variant="secondary">Open reports</Button>
            </Link>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Applications in review" value={pendingApps.length} icon={<GraduationCap className="h-4 w-4" />} hint={`${s.applications.filter((a) => a.status === "Offer made").length} offers out`} />
        <Stat label="Active students" value={active} tone="violet" icon={<Users className="h-4 w-4" />} hint={`${s.cohorts.length} cohorts`} />
        <Stat label="Attendance · 4 wks" value={`${weeks.length ? weeks[weeks.length - 1].rate : 0}%`} tone="mint" icon={<ClipboardCheck className="h-4 w-4" />} hint="this week" trend={weeks.length > 1 ? { value: `${(weeks[weeks.length - 1].rate - weeks[weeks.length - 2].rate).toFixed(1)} pts`, good: weeks[weeks.length - 1].rate >= weeks[weeks.length - 2].rate } : undefined} />
        <Stat label="Fees collected" value={`${fees.rate}%`} tone="amber" icon={<Wallet className="h-4 w-4" />} hint={`${money(fees.outstanding)} outstanding`} />
        <Stat label="Open support cases" value={openCases} tone="coral" icon={<HeartHandshake className="h-4 w-4" />} hint={`${s.cases.filter((c) => c.priority === "Urgent" && c.status !== "Resolved").length} urgent`} />
        <Stat label="Timetable conflicts" value={conflicts.length} tone={conflicts.length ? "rose" : "mint"} icon={<CalendarDays className="h-4 w-4" />} hint={conflicts.length ? "needs attention" : "all clear"} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Admissions funnel" subtitle="Rolling intake · conversion from the previous stage" action={<Link href="/console/admissions" className="text-[0.8rem] font-semibold text-brand hover:underline">Pipeline →</Link>} />
          <div className="p-5">
            <Funnel stages={f.map((x, i) => ({ ...x, color: ["#3e63dd", "#5b7be6", "#7357db", "#0f9f7a", "#0b7f62"][i] }))} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Fee status" subtitle="All invoices this academic year" />
          <div className="p-5">
            <Donut
              segments={[
                { label: "Paid", value: fees.paid, color: "#0f9f7a" },
                { label: "Due (not yet)", value: fees.due, color: "#5b7be6" },
                { label: "Partially paid", value: fees.partially, color: "#e0a030" },
                { label: "Overdue", value: fees.overdue, color: "#dc3d55" },
              ]}
              center={
                <div>
                  <p className="text-lg font-bold">{fees.rate}%</p>
                  <p className="text-[0.65rem] text-ink-3">collected</p>
                </div>
              }
            />
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Attendance trend" subtitle="All cohorts · weekly attendance rate" />
          <div className="px-5 pt-5 pb-9">
            <Trend points={weeks.map((w) => w.rate)} labels={weeks.map((w) => w.label)} min={70} max={100} format={(v) => `${v}%`} color="#0f9f7a" />
          </div>
        </Card>
        <Card>
          <CardHeader title="Needs attention" subtitle="Students flagged by progress rules" icon={<AlertTriangle className="h-4 w-4" />} />
          {risk.length === 0 ? (
            <EmptyState title="No students flagged" />
          ) : (
            <ul className="divide-y divide-line-2">
              {risk.slice(0, 5).map(({ student, snap }) => (
                <li key={student.id}>
                  <Link href={`/console/students/${student.id}?tab=progress`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-paper/60">
                    <Avatar name={`${student.firstName} ${student.lastName}`} hue={student.hue} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {student.firstName} {student.lastName}
                      </p>
                      <p className="truncate text-[0.74rem] text-ink-3">{snap.flags.slice(0, 2).join(" · ")}</p>
                    </div>
                    <StatusBadge status={snap.risk} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader title={me.role === "lecturer" ? "Your classes today" : "Classes today"} subtitle={todayIdx < 5 ? DAYS[todayIdx] : "No teaching at the weekend"} />
          {today.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="No classes today" />
          ) : (
            <ul className="scroll-thin max-h-80 divide-y divide-line-2 overflow-y-auto">
              {today.map((x) => {
                const c = s.courses.find((cc) => cc.id === x.courseId)!;
                return (
                  <li key={x.id} className="flex items-center gap-3 px-5 py-2.5">
                    <span className="w-12 shrink-0 text-[0.78rem] font-bold text-ink tabular-nums">{hhmm(x.start)}</span>
                    <span className="h-8 w-1 rounded-full" style={{ background: s.programs.find((p) => p.id === c.programId)?.accent }} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {c.code} · {x.kind}
                      </p>
                      <p className="truncate text-[0.74rem] text-ink-3">{s.rooms.find((r) => r.id === x.roomId)?.name} · {s.users.find((u) => u.id === x.lecturerId)?.name}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="AI awaiting approval" subtitle="Recommendations need a person to decide" icon={<Sparkles className="h-4 w-4" />} />
          {s.aiRuns.filter((r) => r.approval === "pending").length === 0 ? (
            <EmptyState title="Nothing waiting" body="Progress and timetable recommendations land here for review." />
          ) : (
            <ul className="divide-y divide-line-2">
              {s.aiRuns
                .filter((r) => r.approval === "pending")
                .slice(0, 5)
                .map((r) => (
                  <li key={r.id} className="px-5 py-3">
                    <p className="text-sm font-semibold text-ink capitalize">{r.agent} assistant</p>
                    <p className="line-clamp-1 text-[0.78rem] text-ink-3">{r.output.answer}</p>
                  </li>
                ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Recent activity" subtitle="From the audit trail" action={can(me, "audit.view") ? <Link href="/console/audit" className="text-[0.8rem] font-semibold text-brand hover:underline">All →</Link> : null} />
          <ul className="divide-y divide-line-2">
            {s.audit
              .filter((a) => !a.action.endsWith(".view") && a.action !== "session.sign_in")
              .slice(0, 6)
              .map((a) => (
                <li key={a.id} className="flex items-start gap-3 px-5 py-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-[0.82rem] text-ink">{a.detail}</p>
                    <p className="text-[0.7rem] text-ink-3">
                      {s.users.find((u) => u.id === a.actorId)?.name ?? "Applicant"} · {relTime(a.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      </div>

      {conflicts.length > 0 && can(me, "timetable.manage") && (
        <Card className="mt-5 flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center">
          <Badge tone="rose">{conflicts.length} timetable conflicts</Badge>
          <p className="flex-1 text-sm text-ink-2">{conflicts.map((c) => c.kind).join(" and ")} detected. The Timetable Assistant can propose verified fixes.</p>
          <Link href="/console/timetable">
            <Button size="sm">
              Resolve now <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </Card>
      )}
    </>
  );
}
