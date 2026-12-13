"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Briefcase, CalendarDays, Clock, FileCheck2, MonitorSmartphone, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { money } from "@/lib/util";
import type { Program } from "@/lib/types";
import { Assistant } from "@/components/assistant";
import { Badge, Button, Card, cx, Drawer, SearchInput, Tabs } from "@/components/ui";

const LEVELS = ["All", "Undergraduate", "Postgraduate", "Diploma"] as const;

export default function ApplyHome() {
  const programs = useStore((s) => s.programs);
  const feePlans = useStore((s) => s.feePlans);
  const signIn = useStore((s) => s.signIn);
  const userId = useStore((s) => s.userId);
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("All");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Program | null>(null);

  // The public site is anonymous: browsing here signs out any staff persona.
  useEffect(() => {
    if (userId) signIn(null);
  }, [userId, signIn]);

  const list = useMemo(
    () => programs.filter((p) => (level === "All" ? true : p.level === level)).filter((p) => `${p.name} ${p.faculty} ${p.summary}`.toLowerCase().includes(q.toLowerCase())),
    [programs, level, q],
  );

  return (
    <>
      <section className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-brand via-[#5568e3] to-violet px-6 py-10 text-white shadow-pop sm:px-10 sm:py-14">
        <div className="absolute -top-16 -right-10 h-64 w-64 rounded-full bg-coral/40 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="relative max-w-2xl">
          <Badge className="bg-white/15 text-white ring-white/25">Applications open · next intake</Badge>
          <h1 className="font-display mt-4 text-4xl leading-tight font-semibold sm:text-5xl">Find your programme. Apply in minutes.</h1>
          <p className="mt-4 text-[1.02rem] text-white/85">Explore our courses, ask the Admissions Assistant anything about entry requirements, and track your application from one place.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#programmes">
              <Button variant="coral" size="lg">
                Browse programmes <ArrowRight className="h-4 w-4" />
              </Button>
            </a>
            <a href="#ask">
              <Button variant="secondary" size="lg" icon={<Sparkles className="h-4 w-4 text-brand" />}>
                Ask the assistant
              </Button>
            </a>
          </div>
        </div>
      </section>

      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <section id="programmes">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-2xl font-semibold text-ink">Programmes</h2>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <SearchInput value={q} onChange={setQ} placeholder="Search programmes" />
              <Tabs value={level} onChange={setLevel} items={LEVELS.map((l) => ({ value: l, label: l }))} />
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {list.map((p) => {
              const plan = feePlans.find((f) => f.programId === p.id);
              return (
                <article key={p.id} className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-card transition hover:-translate-y-1 hover:shadow-pop">
                  <div className="relative h-28 overflow-hidden" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent}bb)` }}>
                    <div className="absolute -right-6 -bottom-10 h-36 w-36 rounded-full bg-white/15" />
                    <div className="absolute top-4 left-5 flex gap-2">
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[0.7rem] font-bold text-white">{p.level}</span>
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[0.7rem] font-bold text-white">{p.mode}</span>
                    </div>
                    <p className="font-display absolute bottom-3 left-5 text-[1.35rem] font-semibold text-white">{p.code}</p>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-[1.05rem] font-bold text-ink">{p.name}</h3>
                    <p className="mt-0.5 text-[0.78rem] font-semibold text-ink-3">{p.faculty}</p>
                    <p className="mt-2 line-clamp-3 text-sm text-ink-2">{p.summary}</p>
                    <div className="mt-4 grid grid-cols-3 gap-2 text-[0.76rem]">
                      <Fact icon={<Clock className="h-3.5 w-3.5" />} k="Duration" v={`${p.durationMonths} mo`} />
                      <Fact icon={<CalendarDays className="h-3.5 w-3.5" />} k="Intake" v={p.intake} />
                      <Fact icon={<Briefcase className="h-3.5 w-3.5" />} k="Tuition / yr" v={plan ? money(plan.tuition) : "TBC"} />
                    </div>
                    <div className="mt-auto flex gap-2 pt-5">
                      <Button variant="secondary" className="flex-1" onClick={() => setOpen(p)}>
                        Details
                      </Button>
                      <Link href={`/apply/${p.code}`} className="flex-1">
                        <Button className="w-full">Apply</Button>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <aside id="ask" className="xl:sticky xl:top-24 xl:self-start">
          <Card className="flex h-[36rem] flex-col overflow-hidden">
            <Assistant agent="admissions" title="Admissions Assistant" subtitle="Answers from the approved catalogue" className="h-full" />
          </Card>
          <p className="mt-3 px-1 text-[0.75rem] text-ink-3">The assistant answers only from approved programme information. Admission decisions are always made by our admissions team.</p>
        </aside>
      </div>

      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.name ?? ""} width="max-w-lg">
        {open && <ProgramDetail p={open} />}
      </Drawer>
    </>
  );
}

function Fact({ icon, k, v }: { icon: React.ReactNode; k: string; v: string }) {
  return (
    <div className="rounded-xl bg-paper px-2.5 py-2">
      <p className="flex items-center gap-1 text-ink-3">
        {icon}
        {k}
      </p>
      <p className="mt-0.5 truncate font-bold text-ink">{v}</p>
    </div>
  );
}

function ProgramDetail({ p }: { p: Program }) {
  const plan = useStore((s) => s.feePlans.find((f) => f.programId === p.id));
  const courses = useStore((s) => s.courses.filter((c) => c.programId === p.id));
  return (
    <div className="space-y-6 text-sm">
      <div className="rounded-2xl p-4 text-white" style={{ background: p.accent }}>
        <p className="text-[0.72rem] font-bold tracking-widest uppercase opacity-80">
          {p.level} · {p.mode}
        </p>
        <p className="mt-1 text-white/95">{p.summary}</p>
      </div>
      <section>
        <h3 className="flex items-center gap-1.5 font-bold text-ink">
          <FileCheck2 className="h-4 w-4 text-brand" /> Entry requirements
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-2">
          {p.requirements.map((r) => (
            <li key={r}>{r}</li>
          ))}
          <li>Minimum previous-study average: {p.minGrade}%</li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {p.requiredDocs.map((d) => (
            <Badge key={d} tone="brand">
              {d}
            </Badge>
          ))}
        </div>
      </section>
      {courses.length > 0 && (
        <section>
          <h3 className="font-bold text-ink">First-year courses</h3>
          <ul className="mt-2 space-y-1.5">
            {courses.map((c) => (
              <li key={c.id} className="flex items-center justify-between rounded-xl bg-paper px-3 py-2">
                <span>
                  <span className="font-semibold text-ink">{c.code}</span> <span className="text-ink-2">{c.title}</span>
                </span>
                <span className="text-[0.75rem] text-ink-3">{c.credits} credits</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {plan && (
        <section>
          <h3 className="font-bold text-ink">Fees</h3>
          <p className="mt-1 text-ink-2">
            {money(plan.tuition)} tuition per year plus {money(plan.registration)} registration, payable in {plan.installments.length} instalments.
          </p>
        </section>
      )}
      <section>
        <h3 className="flex items-center gap-1.5 font-bold text-ink">
          <MonitorSmartphone className="h-4 w-4 text-brand" /> Careers
        </h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {p.careers.map((c) => (
            <span key={c} className={cx("rounded-full border border-line px-2.5 py-1 text-[0.78rem] text-ink-2")}>
              {c}
            </span>
          ))}
        </div>
      </section>
      <Link href={`/apply/${p.code}`}>
        <Button size="lg" className="w-full">
          Apply for {p.code} <ArrowRight className="h-4 w-4" />
        </Button>
      </Link>
    </div>
  );
}
