"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, BookOpenCheck, CalendarClock, GraduationCap, KeyRound, Sparkles, Users, Wallet } from "lucide-react";
import { useStore } from "@/lib/store";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/rbac";
import { PERSONA_ORDER } from "@/lib/seed";
import type { Role } from "@/lib/types";
import { Avatar, Badge, Button, cx } from "@/components/ui";
import { Logo } from "@/components/providers";
import { AiModeBadge } from "@/components/assistant";

const SURFACE: Record<Role, string> = {
  admin: "Staff console",
  admissions: "Staff console",
  coordinator: "Staff console",
  lecturer: "Staff console",
  finance: "Staff console",
  counsellor: "Staff console",
  student: "Student app · mobile",
  guardian: "Parent portal",
};

export default function SignIn() {
  const users = useStore((s) => s.users);
  const signIn = useStore((s) => s.signIn);
  const institution = useStore((s) => s.settings.institution);
  const setGuide = useStore((s) => s.setGuide);
  const router = useRouter();

  const personas = PERSONA_ORDER.map((role) => users.find((u) => u.role === role && (role !== "lecturer" || u.name.includes("Raman")))!).filter(Boolean);

  const enter = (id: string, role: Role) => {
    signIn(id);
    router.push(ROLE_HOME[role]);
  };

  return (
    <main className="paper-grain min-h-dvh">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:px-10 lg:py-14">
        <section className="flex flex-col">
          <div className="flex items-center justify-between">
            <Logo />
            <AiModeBadge />
          </div>
          <div className="mt-12 lg:mt-20">
            <Badge tone="coral">Industry demo · Education &amp; institutional administration</Badge>
            <h1 className="font-display animate-rise mt-5 text-[2.6rem] leading-[1.02] font-semibold text-ink sm:text-[3.6rem]">
              One calm place for <em className="text-brand not-italic">admissions</em>, teaching and student life.
            </h1>
            <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-ink-2">
              EduPilot AI connects applications, student records, timetables, attendance, learning, fees and support — with five AI assistants that cite their sources and always leave the decision with your staff.
            </p>
          </div>

          <ul className="mt-10 grid max-w-xl grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            {[
              { icon: GraduationCap, t: "Admissions pipeline" },
              { icon: CalendarClock, t: "Conflict-free timetables" },
              { icon: BookOpenCheck, t: "Attendance & grades" },
              { icon: Wallet, t: "Fees & payments" },
              { icon: Users, t: "Student support" },
              { icon: Sparkles, t: "5 cited AI assistants" },
            ].map(({ icon: I, t }) => (
              <li key={t} className="flex items-center gap-2 rounded-xl border border-line bg-white/70 px-3 py-2.5 font-medium text-ink-2">
                <I className="h-4 w-4 shrink-0 text-coral" /> {t}
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Button size="lg" variant="coral" onClick={() => { signIn(null); router.push("/apply"); }}>
              Apply as a prospective student <ArrowRight className="h-4 w-4" />
            </Button>
            <Button size="lg" variant="secondary" onClick={() => setGuide(true)}>
              Open the guided demo
            </Button>
          </div>
          <p className="mt-auto pt-10 text-[0.75rem] text-ink-3">
            {institution} is a fictional institution. All people, records and transactions are synthetic. A NEXVYRA Labs demonstration.
          </p>
        </section>

        <section className="animate-rise rounded-[1.75rem] border border-line bg-white p-5 shadow-pop sm:p-7">
          <div className="flex items-center gap-2 text-[0.72rem] font-bold tracking-[0.14em] text-ink-3 uppercase">
            <KeyRound className="h-3.5 w-3.5" /> Demo sign-in
          </div>
          <h2 className="font-display mt-2 text-2xl font-semibold">Choose who you are today</h2>
          <p className="mt-1 text-sm text-ink-2">Each persona has its own permissions, enforced on every action — not just hidden buttons.</p>
          <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {personas.map((u) => (
              <li key={u.id}>
                <button onClick={() => enter(u.id, u.role)} className={cx("group flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-card")}>
                  <Avatar name={u.name} hue={u.hue} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">{u.name}</span>
                    <span className="block truncate text-[0.75rem] text-ink-3">{ROLE_LABEL[u.role]}</span>
                    <span className="mt-1 inline-block rounded-md bg-paper-2 px-1.5 py-0.5 text-[0.65rem] font-semibold text-ink-2">{SURFACE[u.role]}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-brand" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-xl bg-paper px-3.5 py-2.5 text-[0.78rem] text-ink-2">
            Demo accounts sign in without a password. Production deployments use your identity provider (SSO), role-based access and tenant isolation.
          </p>
        </section>
      </div>
    </main>
  );
}
