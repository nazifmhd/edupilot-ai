"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  FileClock,
  GraduationCap,
  HeartHandshake,
  Home,
  LayoutDashboard,
  Library,
  LogOut,
  Mail,
  Menu,
  NotebookPen,
  Settings,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useMe, useStore } from "@/lib/store";
import { can, ROLE_HOME, ROLE_LABEL, type Permission } from "@/lib/rbac";
import { cohortSizes, timetableConflicts } from "@/lib/rules";
import { AGENTS } from "@/lib/ai/agents";
import { relTime } from "@/lib/util";
import { Avatar, Badge, Button, cx, Drawer, EmptyState, PermissionDenied, toast } from "./ui";
import { Logo } from "./providers";
import { AiModeBadge } from "./assistant";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
  perm: Permission;
  badge?: (s: ReturnType<typeof useStore.getState>) => number;
}
const NAV: { group: string; items: NavItem[] }[] = [
  { group: "Overview", items: [{ href: "/console", label: "Dashboard", icon: LayoutDashboard, perm: "dashboard.view" }] },
  {
    group: "Students",
    items: [
      { href: "/console/admissions", label: "Admissions", icon: GraduationCap, perm: "admissions.view", badge: (s) => s.applications.filter((a) => a.status === "Submitted" || a.status === "Under review").length },
      { href: "/console/students", label: "Students", icon: Users, perm: "students.view" },
      { href: "/console/support", label: "Student support", icon: HeartHandshake, perm: "support.view", badge: (s) => s.cases.filter((c) => c.status === "Open").length },
    ],
  },
  {
    group: "Academics",
    items: [
      { href: "/console/programs", label: "Programmes", icon: Library, perm: "timetable.view" },
      { href: "/console/timetable", label: "Timetable", icon: CalendarDays, perm: "timetable.view", badge: (s) => timetableConflicts(s.slots, s.rooms, cohortSizes(s.students, s.cohorts)).length },
      { href: "/console/attendance", label: "Attendance", icon: ClipboardCheck, perm: "attendance.view" },
      { href: "/console/learning", label: "Learning", icon: BookOpen, perm: "learning.view" },
      { href: "/console/assessments", label: "Assessments", icon: NotebookPen, perm: "grades.view" },
    ],
  },
  {
    group: "Operations",
    items: [
      { href: "/console/finance", label: "Fees & payments", icon: Wallet, perm: "finance.view" },
      { href: "/console/comms", label: "Communications", icon: Mail, perm: "comms.view" },
      { href: "/console/reports", label: "Reports", icon: BarChart3, perm: "reports.view" },
    ],
  },
  {
    group: "Governance",
    items: [
      { href: "/console/ai", label: "AI assistants", icon: Bot, perm: "ai.runs.view" },
      { href: "/console/audit", label: "Audit log", icon: FileClock, perm: "audit.view" },
      { href: "/console/settings", label: "Settings", icon: Settings, perm: "settings.manage" },
    ],
  },
];

export function ConsoleShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileNav, setMobileNav] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  useEffect(() => {
    if (!me) router.replace("/");
    else if (me.role === "student" || me.role === "guardian") router.replace(ROLE_HOME[me.role]);
  }, [me, router]);
  useEffect(() => setMobileNav(false), [pathname]);

  if (!me || me.role === "student" || me.role === "guardian") return null;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white/70 backdrop-blur lg:flex">
        <SidebarContent />
      </aside>
      {mobileNav && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="animate-fade absolute inset-0 bg-ink/30" onClick={() => setMobileNav(false)} />
          <aside className="animate-rise absolute inset-y-0 left-0 flex w-[17rem] flex-col bg-white shadow-pop">
            <button className="absolute top-4 right-3 rounded-lg p-1.5 text-ink-3 hover:bg-paper-2" onClick={() => setMobileNav(false)} aria-label="Close menu">
              <X className="h-4 w-4" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}
      <div className="min-w-0">
        <TopBar onMenu={() => setMobileNav(true)} onAi={() => setAiOpen(true)} />
        <main className="mx-auto max-w-[1400px] px-4 pt-6 pb-24 sm:px-6 lg:px-8">{children}</main>
      </div>
      <AiActivityDrawer open={aiOpen} onClose={() => setAiOpen(false)} />
    </div>
  );
}

function SidebarContent() {
  const me = useMe()!;
  const pathname = usePathname();
  const state = useStore();
  return (
    <>
      <div className="px-5 pt-5 pb-4">
        <Link href="/console" aria-label="Home">
          <Logo />
        </Link>
      </div>
      <nav className="scroll-thin flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
        {NAV.map((g) => {
          const items = g.items.filter((i) => can(me, i.perm));
          if (!items.length) return null;
          return (
            <div key={g.group} className="mt-4 first:mt-0">
              <p className="px-3 pb-1.5 text-[0.66rem] font-bold tracking-[0.14em] text-ink-3 uppercase">{g.group}</p>
              <ul className="space-y-0.5">
                {items.map((i) => {
                  const active = i.href === "/console" ? pathname === "/console" : pathname.startsWith(i.href);
                  const count = i.badge?.(state) ?? 0;
                  return (
                    <li key={i.href}>
                      <Link href={i.href} className={cx("group flex items-center gap-2.5 rounded-xl px-3 py-2 text-[0.86rem] font-semibold transition", active ? "bg-brand text-white shadow-[0_6px_16px_-10px_var(--color-brand)]" : "text-ink-2 hover:bg-paper-2 hover:text-ink")}>
                        <i.icon className={cx("h-[1.05rem] w-[1.05rem]", active ? "text-white" : "text-ink-3 group-hover:text-ink-2")} />
                        <span className="flex-1">{i.label}</span>
                        {count > 0 && <span className={cx("rounded-full px-1.5 text-[0.68rem] tabular-nums", active ? "bg-white/20 text-white" : i.href.includes("timetable") ? "bg-rose-soft text-rose" : "bg-coral-soft text-[#c2412f]")}>{count}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-line-2 p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-paper px-3 py-2.5">
          <Avatar name={me.name} hue={me.hue} size={32} />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[0.8rem] font-bold text-ink">{me.name}</p>
            <p className="truncate text-[0.7rem] text-ink-3">{ROLE_LABEL[me.role]}</p>
          </div>
        </div>
      </div>
    </>
  );
}

function TopBar({ onMenu, onAi }: { onMenu: () => void; onAi: () => void }) {
  const pending = useStore((s) => s.aiRuns.filter((r) => r.approval === "pending").length);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </Button>
        <div className="lg:hidden">
          <Logo compact />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden sm:block">
            <AiModeBadge />
          </div>
          <Button variant="secondary" size="sm" onClick={onAi} icon={<Activity className="h-3.5 w-3.5" />}>
            <span className="hidden sm:inline">AI activity</span>
            {pending > 0 && <span className="rounded-full bg-violet px-1.5 text-[0.68rem] text-white tabular-nums">{pending}</span>}
          </Button>
          <PersonaSwitcher />
        </div>
      </div>
    </header>
  );
}

export function PersonaSwitcher({ align = "right" }: { align?: "right" | "left" }) {
  const me = useMe();
  const users = useStore((s) => s.users);
  const signIn = useStore((s) => s.signIn);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => {
    const staff = users.filter((u) => !["student", "guardian"].includes(u.role));
    return [
      { label: "Staff", users: staff },
      { label: "Student & family", users: users.filter((u) => u.role === "student" || u.role === "guardian") },
    ];
  }, [users]);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl border border-line bg-white py-1 pr-2 pl-1 shadow-card transition hover:border-ink-3/30" aria-expanded={open} aria-haspopup="menu">
        {me ? <Avatar name={me.name} hue={me.hue} size={28} /> : <span className="grid h-7 w-7 place-items-center rounded-full bg-paper-2 text-[0.7rem] font-bold text-ink-3">?</span>}
        <span className="hidden max-w-36 truncate text-[0.8rem] font-semibold text-ink md:inline">{me?.name ?? "Applicant"}</span>
        <ChevronDown className="h-3.5 w-3.5 text-ink-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div role="menu" className={cx("animate-rise absolute top-11 z-50 w-72 rounded-2xl border border-line bg-white p-2 shadow-pop", align === "right" ? "right-0" : "left-0")}>
            <p className="px-2.5 pt-1.5 pb-2 text-[0.7rem] font-semibold text-ink-3">Switch persona (demo)</p>
            <div className="scroll-thin max-h-[60vh] overflow-y-auto">
              {groups.map((g) => (
                <div key={g.label} className="mb-1">
                  <p className="px-2.5 py-1 text-[0.64rem] font-bold tracking-[0.12em] text-ink-3 uppercase">{g.label}</p>
                  {g.users.map((u) => (
                    <button
                      key={u.id}
                      role="menuitem"
                      onClick={() => {
                        signIn(u.id);
                        setOpen(false);
                        router.push(ROLE_HOME[u.role]);
                        toast.info(`Now viewing as ${u.name} · ${ROLE_LABEL[u.role]}`);
                      }}
                      className={cx("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-paper", me?.id === u.id && "bg-brand-tint")}
                    >
                      <Avatar name={u.name} hue={u.hue} size={28} />
                      <span className="min-w-0">
                        <span className="block truncate text-[0.8rem] font-semibold text-ink">{u.name}</span>
                        <span className="block truncate text-[0.7rem] text-ink-3">{u.title}</span>
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <div className="mt-1 border-t border-line-2 pt-1">
              <button
                onClick={() => {
                  signIn(null);
                  setOpen(false);
                  router.push("/");
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-[0.8rem] font-semibold text-ink-2 hover:bg-paper"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const KIND_LABEL = { suggestion: { t: "Suggestion", tone: "sky" }, draft: { t: "Draft · hand-off", tone: "amber" }, completed: { t: "Completed action", tone: "mint" }, "awaiting-approval": { t: "Awaiting approval", tone: "violet" } } as const;

export function AiActivityDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const runs = useStore((s) => s.aiRuns);
  const users = useStore((s) => s.users);
  const resolve = useStore((s) => s.resolveRun);
  const me = useMe();
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div>
          <p className="flex items-center gap-1.5 font-bold text-ink">
            <Sparkles className="h-4 w-4 text-violet" /> AI activity
          </p>
          <p className="text-[0.75rem] text-ink-3">Every suggestion, draft and approval — with its trace.</p>
        </div>
      }
    >
      {runs.length === 0 ? (
        <EmptyState icon={<Bot className="h-5 w-5" />} title="No AI runs yet" body="Ask any assistant a question and it will appear here with its trace, sources and status." />
      ) : (
        <ul className="divide-y divide-line-2">
          {runs.slice(0, 40).map((r) => {
            const k = KIND_LABEL[r.kind];
            const actor = users.find((u) => u.id === r.actorId);
            return (
              <li key={r.id} className="px-5 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.8rem] font-bold text-ink">{AGENTS[r.agent].name}</p>
                  <span className="text-[0.7rem] text-ink-3">{relTime(r.createdAt)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[0.8rem] text-ink-2">“{r.prompt}”</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge tone={k.tone}>{k.t}</Badge>
                  <Badge tone={r.mode === "live" ? "brand" : "amber"}>{r.mode === "live" ? "Live" : "Offline"}</Badge>
                  <span className="text-[0.7rem] text-ink-3">{actor?.name ?? "Applicant"}</span>
                </div>
                {r.approval === "pending" && can(me, "ai.approve") && (
                  <div className="mt-2.5 flex gap-2">
                    <Button size="sm" onClick={() => { resolve(r.id, "approved"); toast.success("Recommendation approved and logged"); }}>
                      Approve
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => resolve(r.id, "dismissed")}>
                      Dismiss
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}

/** Page-level permission gate (the store actions enforce the same rules again). */
export function Guard({ perm, what, children }: { perm: Permission; what: string; children: ReactNode }) {
  const me = useMe();
  if (!can(me, perm)) return <PermissionDenied what={what} />;
  return <>{children}</>;
}
