"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Bell, BookOpen, CalendarDays, Home, ListChecks, LogOut, Wallet } from "lucide-react";
import { useMe, useStore } from "@/lib/store";
import { ROLE_HOME } from "@/lib/rbac";
import { Avatar, Button, cx } from "@/components/ui";
import { LogoMark } from "@/components/providers";

const TABS = [
  { href: "/portal", label: "Home", icon: Home },
  { href: "/portal/timetable", label: "Schedule", icon: CalendarDays },
  { href: "/portal/learn", label: "Learn", icon: BookOpen },
  { href: "/portal/assignments", label: "Tasks", icon: ListChecks },
  { href: "/portal/fees", label: "Fees", icon: Wallet },
];

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const path = usePathname();
  const router = useRouter();
  const users = useStore((s) => s.users);
  const signIn = useStore((s) => s.signIn);
  const institution = useStore((s) => s.settings.shortName);
  const student = useStore((s) => s.students.find((x) => x.id === me?.studentId));
  const notices = useStore((s) => s.notifications.filter((n) => n.to === student?.email).length);

  useEffect(() => {
    if (me && me.role !== "student") router.replace(ROLE_HOME[me.role]);
  }, [me, router]);

  if (!me || me.role !== "student") {
    const maya = users.find((u) => u.role === "student");
    return (
      <div className="grid min-h-dvh place-items-center bg-paper p-6">
        <div className="max-w-sm text-center">
          <LogoMark size={48} />
          <h1 className="font-display mt-4 text-2xl font-semibold">Student app</h1>
          <p className="mt-2 text-sm text-ink-2">Sign in as a student to see the mobile portal.</p>
          {maya && (
            <Button className="mt-5" onClick={() => signIn(maya.id)}>
              Continue as {maya.name}
            </Button>
          )}
          <Link href="/" className="mt-3 block text-[0.8rem] font-semibold text-ink-3">
            Choose another persona
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[radial-gradient(circle_at_20%_0%,var(--color-brand-soft),transparent_45%),radial-gradient(circle_at_90%_100%,var(--color-coral-soft),transparent_40%)] bg-paper sm:py-6">
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col bg-paper sm:min-h-[calc(100dvh-3rem)] sm:overflow-hidden sm:rounded-[2.25rem] sm:border sm:border-line sm:shadow-pop">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line-2 bg-paper/90 px-4 py-3 backdrop-blur">
          <Avatar name={me.name} hue={me.hue} size={36} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-bold text-ink">{me.name}</p>
            <p className="truncate text-[0.72rem] text-ink-3">
              {institution} · {student?.studentNo}
            </p>
          </div>
          <Link href="/portal/support" className="relative rounded-xl p-2 text-ink-2 hover:bg-paper-2" aria-label="Notices and support">
            <Bell className="h-5 w-5" />
            {notices > 0 && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-coral" />}
          </Link>
          <button
            onClick={() => {
              signIn(null);
              router.push("/");
            }}
            className="rounded-xl p-2 text-ink-3 hover:bg-paper-2"
            aria-label="Sign out"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </header>
        <main className="flex-1 px-4 pt-4 pb-28">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-line-2 bg-white/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:absolute sm:rounded-b-[2.25rem]" aria-label="Student app">
          <ul className="grid grid-cols-5">
            {TABS.map((t) => {
              const active = t.href === "/portal" ? path === "/portal" : path.startsWith(t.href);
              return (
                <li key={t.href}>
                  <Link href={t.href} className={cx("flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.66rem] font-semibold transition", active ? "text-brand" : "text-ink-3")}>
                    <span className={cx("grid h-8 w-12 place-items-center rounded-full transition", active && "bg-brand-soft")}>
                      <t.icon className="h-5 w-5" />
                    </span>
                    {t.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
