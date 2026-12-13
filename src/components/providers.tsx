"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { Toaster } from "./ui";
import { DemoGuide } from "./demo-guide";

export function Providers({ children }: { children: React.ReactNode }) {
  // Gate rendering until the per-browser sandbox has been read from storage,
  // so server and client markup never disagree.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setHydrated(true));
    if (useStore.persist.hasHydrated()) setHydrated(true);
    return unsub;
  }, []);
  const primary = useStore((s) => s.settings.primary);
  const accent = useStore((s) => s.settings.accent);

  useEffect(() => {
    document.documentElement.style.setProperty("--brand", primary);
    document.documentElement.style.setProperty("--accent", accent);
  }, [primary, accent]);

  return (
    <>
      {hydrated ? children : <Splash />}
      {hydrated && <DemoGuide />}
      <DemoIndicator />
      <Toaster />
    </>
  );
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-3">
        <LogoMark size={44} />
        <p className="text-sm font-semibold text-ink-3">Preparing the demo workspace…</p>
      </div>
    </div>
  );
}

/** Discreet, always-visible label required on every demo screen. */
function DemoIndicator() {
  return (
    <div className="pointer-events-none fixed bottom-[4.9rem] left-1/2 z-[60] -translate-x-1/2 rounded-full border border-line bg-white/90 px-2.5 py-0.5 text-[0.62rem] whitespace-nowrap sm:bottom-3 sm:px-3 sm:py-1 sm:text-[0.68rem] font-semibold text-ink-3 shadow-card backdrop-blur print:hidden">
      <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-coral align-middle" aria-hidden />
      Demo environment — synthetic data
    </div>
  );
}

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="var(--color-brand)" />
      <path d="M14 26 32 17l18 9-18 9z" fill="#fff" />
      <path d="M21 30v9c0 3 5 6 11 6s11-3 11-6v-9l-11 5.5z" fill="#fff" opacity=".85" />
      <circle cx="49" cy="40" r="5" fill="var(--color-coral)" />
    </svg>
  );
}

export function Logo({ compact }: { compact?: boolean }) {
  const name = useStore((s) => s.settings.shortName);
  const powered = useStore((s) => s.settings.poweredBy);
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={34} />
      {!compact && (
        <div className="leading-tight">
          <p className="font-display text-[1.05rem] font-semibold text-ink">{name}</p>
          <p className="text-[0.66rem] font-bold tracking-[0.12em] text-ink-3 uppercase">{powered ? "EduPilot AI" : "Student platform"}</p>
        </div>
      )}
    </div>
  );
}
