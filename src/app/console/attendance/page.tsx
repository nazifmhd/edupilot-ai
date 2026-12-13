"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BellRing, CheckCheck, ClipboardCheck, ClipboardList, NotebookPen } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { attendanceRate, progressSnapshot } from "@/lib/rules";
import { attendanceByWeek } from "@/lib/metrics";
import { addDays, DAYS, fmtDate, hhmm, isoDate, startOfWeek } from "@/lib/util";
import type { AttendanceStatus, TimetableSlot } from "@/lib/types";
import { Guard } from "@/components/console-shell";
import { Avatar, Badge, Button, Card, CardHeader, cx, done, EmptyState, Input, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { Trend } from "@/components/charts";

const STATUSES: AttendanceStatus[] = ["Present", "Late", "Absent", "Excused"];
const STATUS_STYLE: Record<AttendanceStatus, string> = {
  Present: "bg-mint text-white border-mint",
  Late: "bg-amber text-white border-amber",
  Absent: "bg-rose text-white border-rose",
  Excused: "bg-violet text-white border-violet",
};

export default function AttendancePage() {
  return (
    <Guard perm="attendance.view" what="attendance">
      <Attendance />
    </Guard>
  );
}

interface Session {
  slot: TimetableSlot;
  date: string;
  recorded: boolean;
}

function Attendance() {
  const me = useMe()!;
  const s = useStore();
  const mineOnly = me.role === "lecturer";
  const [open, setOpen] = useState<Session | null>(null);

  const sessions = useMemo(() => {
    const today = new Date();
    const monday = startOfWeek(today);
    const out: Session[] = [];
    for (const slot of s.slots.filter((x) => !mineOnly || x.lecturerId === me.id)) {
      for (const w of [0, -1]) {
        const d = addDays(monday, w * 7 + slot.day);
        if (d > today) continue;
        const date = isoDate(d);
        out.push({ slot, date, recorded: s.attendance.some((a) => a.slotId === slot.id && a.date === date) });
      }
    }
    return out.sort((a, b) => Number(a.recorded) - Number(b.recorded) || b.date.localeCompare(a.date) || a.slot.start - b.slot.start);
  }, [s.slots, s.attendance, mineOnly, me.id]);

  const weeks = useMemo(() => attendanceByWeek(s), [s]);
  const pending = sessions.filter((x) => !x.recorded);
  const myRecords = mineOnly ? s.attendance.filter((a) => s.slots.find((x) => x.id === a.slotId)?.lecturerId === me.id) : s.attendance;
  const recent = myRecords.filter((a) => a.date >= isoDate(addDays(new Date(), -28)));
  const lowAttendance = useMemo(() => {
    const ids = new Set(recent.map((a) => a.studentId));
    return s.students
      .filter((st) => ids.has(st.id))
      .map((st) => ({ st, rate: attendanceRate(recent.filter((a) => a.studentId === st.id)) }))
      .filter((x) => x.rate < 80)
      .sort((a, b) => a.rate - b.rate)
      .slice(0, 8);
  }, [recent, s.students]);

  return (
    <>
      <PageHeader
        eyebrow="Academics"
        title={mineOnly ? "My registers" : "Attendance"}
        description="Take registers in seconds. Absences trigger a simulated SMS to guardians who opted in, and attendance feeds the progress alerts."
        actions={
          can(me, "grades.record") && (
            <Link href="/console/assessments">
              <Button variant="secondary" icon={<NotebookPen className="h-4 w-4" />}>
                Enter marks
              </Button>
            </Link>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Registers to take" value={pending.length} tone={pending.length ? "coral" : "mint"} icon={<ClipboardList className="h-4 w-4" />} />
        <Stat label="Attendance · 28 days" value={`${attendanceRate(recent)}%`} tone="mint" icon={<ClipboardCheck className="h-4 w-4" />} />
        <Stat label="Absences · 28 days" value={recent.filter((a) => a.status === "Absent").length} tone="rose" />
        <Stat label="Guardian notices sent" value={s.notifications.filter((n) => n.related === "attendance").length} tone="violet" icon={<BellRing className="h-4 w-4" />} hint="simulated SMS" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <CardHeader title="Sessions" subtitle="This week and last week · pending registers first" />
          {sessions.length === 0 ? (
            <EmptyState title="No sessions" body="No timetabled sessions for you in the last two weeks." />
          ) : (
            <ul className="divide-y divide-line-2">
              {sessions.slice(0, 24).map((x) => {
                const course = s.courses.find((c) => c.id === x.slot.courseId)!;
                const program = s.programs.find((p) => p.id === course.programId)!;
                const recs = s.attendance.filter((a) => a.slotId === x.slot.id && a.date === x.date);
                return (
                  <li key={`${x.slot.id}-${x.date}`} className="flex items-center gap-4 px-5 py-3">
                    <div className="w-1.5 self-stretch rounded-full" style={{ background: program.accent }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-ink">
                        {course.code} {x.slot.kind} <span className="font-normal text-ink-3">· {course.title}</span>
                      </p>
                      <p className="text-[0.78rem] text-ink-3">
                        {DAYS[x.slot.day]} {fmtDate(x.date, { day: "numeric", month: "short" })} · {hhmm(x.slot.start)}–{hhmm(x.slot.end)} · {s.rooms.find((r) => r.id === x.slot.roomId)?.name} · {s.cohorts.find((c) => c.id === x.slot.cohortId)?.name}
                      </p>
                    </div>
                    {x.recorded ? (
                      <div className="hidden items-center gap-2 sm:flex">
                        <Badge tone="mint">{attendanceRate(recs)}% present</Badge>
                      </div>
                    ) : (
                      <Badge tone="coral" dot>
                        Register pending
                      </Badge>
                    )}
                    <Button size="sm" variant={x.recorded ? "secondary" : "primary"} onClick={() => setOpen(x)} disabled={!can(me, "attendance.record") || (me.role === "lecturer" && x.slot.lecturerId !== me.id)}>
                      {x.recorded ? "Edit" : "Take register"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">Weekly attendance</h2>
            <div className="mt-3">
              <Trend points={weeks.map((w) => w.rate)} labels={weeks.map((w) => w.label)} min={60} max={100} format={(v) => `${v}%`} color="var(--color-mint)" />
            </div>
          </Card>
          <Card>
            <CardHeader title="Below 80% attendance" subtitle="Last 28 days" />
            {lowAttendance.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-ink-3">Everyone is above 80%.</p>
            ) : (
              <ul className="divide-y divide-line-2 pb-2">
                {lowAttendance.map(({ st, rate }) => (
                  <li key={st.id}>
                    <Link href={`/console/students/${st.id}?tab=attendance`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-paper/60">
                      <Avatar name={`${st.firstName} ${st.lastName}`} hue={st.hue} size={30} />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                        {st.firstName} {st.lastName}
                      </span>
                      <StatusBadge status={progressSnapshot(s, st.id).risk} />
                      <span className={cx("w-10 text-right text-sm font-bold tabular-nums", rate < 75 ? "text-rose" : "text-amber")}>{rate}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {open && <RegisterDialog session={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function RegisterDialog({ session, onClose }: { session: Session; onClose: () => void }) {
  const s = useStore();
  const course = s.courses.find((c) => c.id === session.slot.courseId)!;
  const roster = s.students.filter((x) => x.cohortId === session.slot.cohortId && x.status === "Active").sort((a, b) => a.lastName.localeCompare(b.lastName));
  const existing = s.attendance.filter((a) => a.slotId === session.slot.id && a.date === session.date);
  const [entries, setEntries] = useState(() => Object.fromEntries(roster.map((st) => {
    const e = existing.find((a) => a.studentId === st.id);
    return [st.id, { status: (e?.status ?? "Present") as AttendanceStatus, reason: e?.reason ?? "" }];
  })));
  const counts = STATUSES.map((k) => ({ k, n: Object.values(entries).filter((e) => e.status === k).length }));

  const save = () => {
    const r = attempt(() => s.saveRegister(session.slot.id, session.date, roster.map((st) => ({ studentId: st.id, ...entries[st.id] }))));
    if (r.ok) {
      done(r, `Register saved · ${r.value.absent} absent · ${r.value.notified} guardian SMS (simulated)`);
      onClose();
    } else done(r);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Register">
      <div className="animate-fade absolute inset-0 bg-ink/30" onClick={onClose} />
      <div className="animate-rise relative flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-3xl bg-white shadow-pop sm:rounded-3xl">
        <div className="border-b border-line-2 p-5">
          <p className="text-[0.72rem] font-bold tracking-[0.14em] text-coral uppercase">Register</p>
          <h2 className="font-display text-2xl font-semibold text-ink">
            {course.code} {session.slot.kind}
          </h2>
          <p className="text-sm text-ink-3">
            {fmtDate(session.date, { weekday: "long", day: "numeric", month: "long" })} · {hhmm(session.slot.start)} · {roster.length} students
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[0.78rem] text-ink-3">{counts.map(({ k, n }) => `${n} ${k.toLowerCase()}`).join(" · ")}</span>
            <Button size="sm" variant="ghost" className="ml-auto" icon={<CheckCheck className="h-3.5 w-3.5" />} onClick={() => setEntries(Object.fromEntries(roster.map((st) => [st.id, { status: "Present" as AttendanceStatus, reason: "" }])))}>
              All present
            </Button>
          </div>
        </div>
        <ul className="scroll-thin flex-1 divide-y divide-line-2 overflow-y-auto">
          {roster.map((st) => {
            const e = entries[st.id];
            return (
              <li key={st.id} className="px-5 py-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={`${st.firstName} ${st.lastName}`} hue={st.hue} size={32} />
                  <span className="min-w-0 flex-1 text-sm font-semibold text-ink">
                    {st.firstName} {st.lastName}
                    <span className="block text-[0.72rem] font-normal text-ink-3">{st.studentNo}</span>
                  </span>
                  <div className="flex gap-1" role="radiogroup" aria-label={`Attendance for ${st.firstName}`}>
                    {STATUSES.map((k) => (
                      <button
                        key={k}
                        role="radio"
                        aria-checked={e.status === k}
                        onClick={() => setEntries((x) => ({ ...x, [st.id]: { ...x[st.id], status: k } }))}
                        className={cx("h-8 rounded-lg border px-2.5 text-[0.74rem] font-bold transition", e.status === k ? STATUS_STYLE[k] : "border-line bg-white text-ink-3 hover:border-ink-3/40")}
                      >
                        {k[0]}
                        <span className="hidden sm:inline">{k.slice(1)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {(e.status === "Absent" || e.status === "Excused" || e.status === "Late") && (
                  <Input className="mt-2 h-8 text-[0.8rem]" placeholder="Reason (optional)" value={e.reason} onChange={(ev) => setEntries((x) => ({ ...x, [st.id]: { ...x[st.id], reason: ev.target.value } }))} />
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex justify-end gap-2 border-t border-line-2 p-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save register</Button>
        </div>
      </div>
    </div>
  );
}
