"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useStore } from "@/lib/store";
import { Logo } from "./providers";
import { AiModeBadge } from "./assistant";
import { cx } from "./ui";

export function PublicShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const mine = useStore((s) => s.applicantAppIds.length);
  const links = [
    { href: "/apply", label: "Programmes" },
    { href: "/apply/status", label: `My applications${mine ? ` (${mine})` : ""}` },
  ];
  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-40 border-b border-line-2 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 lg:px-8">
          <Link href="/apply" aria-label="Programmes">
            <Logo />
          </Link>
          <nav className="ml-2 hidden items-center gap-1 sm:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={cx("rounded-lg px-3 py-1.5 text-sm font-semibold transition", path === l.href ? "bg-brand-soft text-brand-600" : "text-ink-2 hover:bg-paper-2")}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <AiModeBadge />
            <Link href="/" className="text-[0.8rem] font-semibold text-ink-3 hover:text-ink">
              Staff &amp; student sign-in
            </Link>
          </div>
        </div>
        <nav className="flex gap-1 border-t border-line-2 px-3 py-1.5 sm:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={cx("flex-1 rounded-lg px-3 py-1.5 text-center text-[0.8rem] font-semibold", path === l.href ? "bg-brand-soft text-brand-600" : "text-ink-2")}>
              {l.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 pb-24 lg:px-8">{children}</main>
    </div>
  );
}
