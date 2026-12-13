"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { useMe, useStore } from "@/lib/store";
import type { Student } from "@/lib/types";

/** The signed-in student's own record and timetable — the portal never reads other students' data. */
export function useStudent(): { student: Student; studentSlots: ReturnType<typeof useStore.getState>["slots"] } | null {
  const me = useMe();
  const student = useStore((s) => s.students.find((x) => x.id === me?.studentId));
  const slots = useStore((s) => s.slots);
  if (!student) return null;
  return { student, studentSlots: slots.filter((x) => x.cohortId === student.cohortId) };
}

export function PortalTitle({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      {back && (
        <Link href={back} className="-ml-1.5 rounded-lg p-1 text-ink-3 hover:bg-paper-2" aria-label="Back">
          <ChevronLeft className="h-5 w-5" />
        </Link>
      )}
      <h1 className="font-display flex-1 text-[1.6rem] font-semibold text-ink">{title}</h1>
      {action}
    </div>
  );
}

export function Tile({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-line bg-white p-4 shadow-card ${className}`}>{children}</div>;
}
