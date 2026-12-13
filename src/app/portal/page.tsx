"use client";

import Link from "next/link";
import { AlertCircle, ArrowRight, BarChart3, CalendarCheck, ChevronRight, HeartHandshake, MapPin, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { attendanceRate, courseGrade, invoiceBalance, invoiceStatus } from "@/lib/rules";
import { DAYS, fmtDate, hhmm, isoDate, money } from "@/lib/util";
import { useStudent, Tile } from "@/components/portal-kit";
import { Badge } from "@/components/ui";
import { Ring } from "@/components/charts";

export default function PortalHome() {
  const ctx = useStudent();
  const s = useStore();
  if (!ctx) return null;
  const { student, studentSlots } = ctx;

  const now = new Date();
  const todayIdx = (now.getDay() + 6) % 7;
  const mins = now.getHours() * 60 + now.getMinutes();
  const sorted = [...studentSlots].sort((a, b) => a.day - b.day || a.start - b.start);
  const todays = sorted.filter((x) => x.day === todayIdx);
  const next = sorted.find((x) => (x.day === todayIdx && x.end > mins) || x.day > todayIdx) ?? sorted[0];
  const today = isoDate(now);

  const att = attendanceRate(s.attendance.filter((a) => a.studentId === student.id));
  const courses = s.courses.filter((c) => c.programId === student.programId);
  const grades = courses.map((c) => courseGrade(c.id, student.id, s.assessments, s.grades).percent).filter((x): x is number => x !== null);
  const avg = grades.length ? Math.round(grades.reduce((a, b) => a + b, 0) / grades.length) : null;
  const dueWork = s.assignments
    .filter((a) => courses.some((c) => c.id === a.courseId) && a.dueDate >= today)
    .filter((a) => !s.submissions.some((x) => x.assignmentId === a.id && x.studentId === student.id && x.status !== "Missing"))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const invoices = s.invoices.filter((i) => i.studentId === student.id && !i.cancelled);
  const overdue = invoices.filter((i) => invoiceStatus(i, s.payments) === "Overdue");
  const nextInvoice = invoices.filter((i) => invoiceBalance(i, s.payments) > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[0.78rem] font-semibold text-ink-3">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="font-display text-[1.75rem] leading-tight font-semibold text-ink">Hi {student.firstName} 👋</h1>
      </div>

      {next && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-violet p-5 text-white shadow-pop">
          <div className="absolute -top-8 -right-8 h-32 w-32 rounded-full bg-coral/40 blur-2xl" />
          <p className="text-[0.7rem] font-bold tracking-[0.14em] uppercase opacity-80">{next.day === todayIdx ? "Next class today" : `Next class · ${DAYS[next.day]}`}</p>
          <p className="font-display mt-1 text-2xl font-semibold">{s.courses.find((c) => c.id === next.courseId)?.title}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-white/85">
            {hhmm(next.start)}–{hhmm(next.end)} · {next.kind} · <MapPin className="h-3.5 w-3.5" /> {s.rooms.find((r) => r.id === next.roomId)?.name}
          </p>
          <p className="mt-0.5 text-[0.8rem] text-white/75">{s.users.find((u) => u.id === next.lecturerId)?.name}</p>
        </div>
      )}

      {(overdue.length > 0 || dueWork.length > 0) && (
        <div className="space-y-2">
          {overdue.length > 0 && (
            <Link href="/portal/fees" className="flex items-center gap-3 rounded-2xl border border-rose/20 bg-rose-soft/50 p-3.5">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose" />
              <span className="flex-1 text-sm font-semibold text-ink">{overdue.length} overdue invoice{overdue.length > 1 ? "s" : ""}</span>
              <ChevronRight className="h-4 w-4 text-ink-3" />
            </Link>
          )}
          {dueWork.slice(0, 2).map((a) => (
            <Link key={a.id} href="/portal/assignments" className="flex items-center gap-3 rounded-2xl border border-amber/25 bg-amber-soft/50 p-3.5">
              <CalendarCheck className="h-5 w-5 shrink-0 text-amber" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{a.title}</span>
                <span className="text-[0.74rem] text-ink-3">Due {fmtDate(a.dueDate, { weekday: "short", day: "numeric", month: "short" })}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-3" />
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/portal/attendance">
          <Tile className="flex h-full flex-col items-center text-center">
            <Ring value={att} label={`${Math.round(att)}%`} color={att < 80 ? "var(--color-rose)" : "var(--color-mint)"} size={72} />
            <p className="mt-2 text-[0.8rem] font-bold text-ink">Attendance</p>
          </Tile>
        </Link>
        <Link href="/portal/grades">
          <Tile className="flex h-full flex-col items-center text-center">
            <Ring value={avg ?? 0} label={avg !== null ? `${avg}%` : "—"} size={72} />
            <p className="mt-2 text-[0.8rem] font-bold text-ink">Average grade</p>
          </Tile>
        </Link>
      </div>

      <Tile>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">Today</h2>
          <Link href="/portal/timetable" className="text-[0.78rem] font-semibold text-brand">
            Week →
          </Link>
        </div>
        {todays.length === 0 ? (
          <p className="mt-2 text-sm text-ink-3">No classes today. Enjoy the study time!</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {todays.map((x) => {
              const c = s.courses.find((y) => y.id === x.courseId)!;
              const done = x.end <= mins;
              return (
                <li key={x.id} className={`flex items-center gap-3 ${done ? "opacity-50" : ""}`}>
                  <span className="w-12 text-[0.78rem] font-bold text-ink tabular-nums">{hhmm(x.start)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{c.code} {x.kind}</span>
                    <span className="text-[0.72rem] text-ink-3">{s.rooms.find((r) => r.id === x.roomId)?.name}</span>
                  </span>
                  {done && <Badge>Done</Badge>}
                </li>
              );
            })}
          </ul>
        )}
      </Tile>

      <Link href="/portal/learn" className="flex items-center gap-3 rounded-3xl border border-brand/20 bg-brand-tint p-4">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand text-white">
          <Sparkles className="h-5 w-5" />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-bold text-ink">Stuck on something?</span>
          <span className="text-[0.78rem] text-ink-2">Ask the Learning Assistant — answers cite your course notes.</span>
        </span>
        <ArrowRight className="h-4 w-4 text-brand" />
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/portal/grades">
          <Tile className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-violet" />
            <span className="text-sm font-semibold text-ink">Grades</span>
          </Tile>
        </Link>
        <Link href="/portal/support">
          <Tile className="flex items-center gap-2.5">
            <HeartHandshake className="h-5 w-5 text-coral" />
            <span className="text-sm font-semibold text-ink">Support</span>
          </Tile>
        </Link>
      </div>

      {nextInvoice && (
        <Link href="/portal/fees">
          <Tile className="flex items-center justify-between">
            <span>
              <span className="block text-[0.74rem] font-semibold text-ink-3">Next payment</span>
              <span className="text-sm font-bold text-ink">
                {money(invoiceBalance(nextInvoice, s.payments))} · due {fmtDate(nextInvoice.dueDate, { day: "numeric", month: "short" })}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-ink-3" />
          </Tile>
        </Link>
      )}
    </div>
  );
}
