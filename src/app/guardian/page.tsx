"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BellRing, CalendarDays, LogOut, Mail, MessageSquare, Send, ShieldCheck } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { ROLE_HOME } from "@/lib/rbac";
import { attendanceRate, courseGrade, invoiceBalance, invoiceStatus, letterFor } from "@/lib/rules";
import { DAYS_SHORT, fmtDate, hhmm, money, relTime, sum } from "@/lib/util";
import { AiModeBadge, Assistant } from "@/components/assistant";
import { Avatar, Badge, Button, Callout, Card, CardHeader, done, Field, Input, Progress, StatusBadge, Textarea } from "@/components/ui";
import { Logo } from "@/components/providers";
import { Ring } from "@/components/charts";

export default function GuardianPortal() {
  const me = useMe();
  const router = useRouter();
  const s = useStore();
  const guardian = s.guardians.find((g) => g.id === me?.guardianId);
  const children = s.students.filter((st) => guardian?.studentIds.includes(st.id));
  const [childId, setChildId] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (me && me.role !== "guardian") router.replace(ROLE_HOME[me.role]);
  }, [me, router]);

  if (!me || me.role !== "guardian" || !guardian) {
    const g = s.users.find((u) => u.role === "guardian");
    return (
      <div className="grid min-h-dvh place-items-center bg-paper p-6 text-center">
        <div>
          <h1 className="font-display text-2xl font-semibold">Parent portal</h1>
          {g && (
            <Button className="mt-4" onClick={() => s.signIn(g.id)}>
              Continue as {g.name}
            </Button>
          )}
          <Link href="/" className="mt-3 block text-[0.8rem] font-semibold text-ink-3">
            Choose another persona
          </Link>
        </div>
      </div>
    );
  }

  const child = children.find((c) => c.id === childId) ?? children[0];
  if (!child) return null;
  const program = s.programs.find((p) => p.id === child.programId)!;
  const courses = s.courses.filter((c) => c.programId === child.programId);
  const recs = s.attendance.filter((a) => a.studentId === child.id);
  const att = attendanceRate(recs);
  const recentAbs = recs.filter((a) => a.status === "Absent").sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const invoices = s.invoices.filter((i) => i.studentId === child.id && !i.cancelled).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const balance = sum(invoices.map((i) => invoiceBalance(i, s.payments)));
  const notices = s.notifications.filter((n) => n.to === guardian.email || n.to === guardian.phone || n.body.includes(`${child.firstName} ${child.lastName}`)).slice(0, 6);
  const week = s.slots.filter((x) => x.cohortId === child.cohortId).sort((a, b) => a.day - b.day || a.start - b.start);

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-40 border-b border-line-2 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Logo />
          <Badge tone="coral" className="hidden sm:inline-flex">
            Parent portal
          </Badge>
          <div className="ml-auto flex items-center gap-3">
            <AiModeBadge />
            <Avatar name={me.name} hue={me.hue} size={32} />
            <button
              onClick={() => {
                s.signIn(null);
                router.push("/");
              }}
              className="rounded-lg p-2 text-ink-3 hover:bg-paper-2"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 pb-24">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={`${child.firstName} ${child.lastName}`} hue={child.hue} size={60} />
          <div className="flex-1">
            <p className="text-[0.78rem] font-semibold text-ink-3">Welcome, {guardian.firstName}</p>
            <h1 className="font-display text-3xl font-semibold text-ink">
              {child.firstName}&apos;s progress
            </h1>
            <p className="text-sm text-ink-3">
              {program.name} · {child.studentNo}
            </p>
          </div>
          {children.length > 1 && (
            <div className="flex gap-2">
              {children.map((c) => (
                <Button key={c.id} size="sm" variant={c.id === child.id ? "primary" : "secondary"} onClick={() => setChildId(c.id)}>
                  {c.firstName}
                </Button>
              ))}
            </div>
          )}
        </div>

        <Callout tone="brand" icon={<ShieldCheck className="h-4 w-4" />} className="mt-5">
          You can see attendance, grades, fees and notices for students who list you as a guardian. Support and wellbeing records stay private to the student.
        </Callout>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Card className="p-5">
            <div className="flex items-center gap-4">
              <Ring value={att} label={`${Math.round(att)}%`} size={76} color={att < 80 ? "var(--color-rose)" : "var(--color-mint)"} />
              <div>
                <p className="font-bold text-ink">Attendance</p>
                <p className="text-[0.8rem] text-ink-3">{recs.length} sessions recorded</p>
              </div>
            </div>
            <h3 className="mt-4 text-[0.74rem] font-bold tracking-wide text-ink-3 uppercase">Recent absences</h3>
            {recentAbs.length === 0 ? (
              <p className="mt-1 text-sm text-ink-3">None — great work!</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-sm">
                {recentAbs.map((a) => {
                  const slot = s.slots.find((x) => x.id === a.slotId);
                  return (
                    <li key={a.id} className="flex justify-between">
                      <span>{s.courses.find((c) => c.id === slot?.courseId)?.code} {slot?.kind}</span>
                      <span className="text-ink-3">{fmtDate(a.date, { day: "numeric", month: "short" })}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="p-5 lg:col-span-2">
            <h2 className="font-bold text-ink">Grades</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {courses.map((c) => {
                const g = courseGrade(c.id, child.id, s.assessments, s.grades);
                return (
                  <div key={c.id} className="rounded-xl bg-paper p-3">
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-ink">{c.title}</span>
                      <span className="font-bold tabular-nums">{g.percent !== null ? `${g.percent}% · ${letterFor(g.percent).letter}` : "—"}</span>
                    </div>
                    <Progress className="mt-2" value={g.percent ?? 0} tone={g.percent !== null && g.percent < 50 ? "rose" : "brand"} />
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Fees" subtitle={`Outstanding ${money(balance)}`} />
            <ul className="divide-y divide-line-2">
              {invoices.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span>
                    <span className="font-semibold text-ink">{i.label}</span>
                    <span className="block text-[0.74rem] text-ink-3">Due {fmtDate(i.dueDate)}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-semibold tabular-nums">{money(invoiceBalance(i, s.payments))}</span>
                    <StatusBadge status={invoiceStatus(i, s.payments)} />
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 font-bold text-ink">
              <CalendarDays className="h-4 w-4 text-brand" /> Weekly timetable
            </h2>
            <ul className="mt-3 space-y-1.5 text-[0.82rem]">
              {week.map((x) => (
                <li key={x.id} className="flex justify-between gap-2">
                  <span className="font-semibold text-ink">
                    {DAYS_SHORT[x.day]} {hhmm(x.start)}
                  </span>
                  <span className="truncate text-ink-2">
                    {s.courses.find((c) => c.id === x.courseId)?.code} {x.kind}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Notices" icon={<BellRing className="h-4 w-4" />} />
            {notices.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-ink-3">No notices yet.</p>
            ) : (
              <ul className="divide-y divide-line-2">
                {notices.map((n) => (
                  <li key={n.id} className="flex gap-3 px-5 py-3 text-sm">
                    {n.channel === "SMS" ? <MessageSquare className="mt-0.5 h-4 w-4 text-ink-3" /> : <Mail className="mt-0.5 h-4 w-4 text-ink-3" />}
                    <span className="flex-1">
                      <span className="font-semibold text-ink">{n.subject}</span>
                      <span className="block text-ink-2">{n.body}</span>
                    </span>
                    <span className="text-[0.72rem] whitespace-nowrap text-ink-3">{relTime(n.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="font-bold text-ink">Contact the college</h2>
            <div className="mt-3 space-y-3">
              <Field label="Subject">{(id) => <Input id={id} value={subject} onChange={(e) => setSubject(e.target.value)} />}</Field>
              <Field label="Message">{(id) => <Textarea id={id} rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} />}</Field>
              <Button
                className="w-full"
                icon={<Send className="h-4 w-4" />}
                disabled={subject.trim().length < 3 || msg.trim().length < 10}
                onClick={() => {
                  if (done(attempt(() => s.createCase({ studentId: child.id, category: "Academic", subject: `[Guardian] ${subject}`, description: msg, priority: "Normal" })), "Message sent to the academic coordinator")) {
                    setSubject("");
                    setMsg("");
                  }
                }}
              >
                Send
              </Button>
            </div>
          </Card>

          <Card className="h-[30rem] overflow-hidden lg:col-span-3">
            <Assistant agent="fees" title="Fee Support Assistant" subtitle={`Questions about ${child.firstName}'s invoices`} className="h-full" starters={["What is outstanding right now?", "When is the next instalment due?", "Can we pay in smaller instalments?"]} />
          </Card>
        </div>
      </main>
    </div>
  );
}
