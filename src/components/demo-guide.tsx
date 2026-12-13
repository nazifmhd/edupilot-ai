"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, Circle, Compass, RotateCcw, Sparkles, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { cohortSizes, timetableConflicts } from "@/lib/rules";
import type { DemoState } from "@/lib/types";
import { Button, cx, Modal, toast } from "./ui";

interface Step {
  title: string;
  who: string; // persona name or "Prospective student"
  detail: string;
  href: (s: DemoState) => string;
  done: (s: DemoState) => boolean;
}
interface Scenario {
  key: string;
  title: string;
  blurb: string;
  steps: Step[];
}

const demoApp = (s: DemoState) => s.applications.find((a) => a.demo);
const userByName = (s: DemoState, name: string) => s.users.find((u) => u.name === name);
const after = (s: DemoState, iso: string) => iso > s.seededAt;

export const SCENARIOS: Scenario[] = [
  {
    key: "primary",
    title: "From applicant to classroom",
    blurb: "The full journey: apply, review, offer, enrol, timetable, teach, learn and support.",
    steps: [
      { title: "Explore programmes and ask the Admissions Assistant", who: "Prospective student", detail: "Browse the catalogue and ask, for example, “What do I need to apply for Computer Science?”", href: () => "/apply", done: (s) => s.aiRuns.some((r) => r.agent === "admissions") },
      { title: "Start and submit an application", who: "Prospective student", detail: "Apply to BSc Computer Science, upload the dummy documents and submit.", href: () => "/apply", done: (s) => Boolean(demoApp(s) && demoApp(s)!.status !== "Draft") },
      { title: "Verify documents and make an offer", who: "Leah Okafor", detail: "Open the new application, verify each document, then make an offer.", href: (s) => (demoApp(s) ? `/console/admissions/${demoApp(s)!.id}` : "/console/admissions"), done: (s) => ["Offer made", "Accepted", "Enrolled"].includes(demoApp(s)?.status ?? "") },
      { title: "Accept the offer as the applicant", who: "Prospective student", detail: "Back in the applicant portal, accept the offer.", href: () => "/apply/status", done: (s) => ["Accepted", "Enrolled"].includes(demoApp(s)?.status ?? "") },
      { title: "Enrol into the Spring cohort", who: "Leah Okafor", detail: "Enrolment creates the student record, cohort place and invoices in one step.", href: (s) => (demoApp(s) ? `/console/admissions/${demoApp(s)!.id}` : "/console/admissions"), done: (s) => demoApp(s)?.status === "Enrolled" },
      {
        title: "Generate the cohort timetable",
        who: "Marcus Feld",
        detail: "Generate a conflict-free weekly timetable for the new student's cohort.",
        href: () => "/console/timetable",
        done: (s) => {
          const st = s.students.find((x) => x.id === demoApp(s)?.studentId);
          return Boolean(st && s.slots.some((x) => x.cohortId === st.cohortId));
        },
      },
      { title: "Record attendance and marks", who: "Dr. Priya Raman", detail: "Take the pending CS101 register, then enter the two missing midterm marks.", href: () => "/console/attendance", done: (s) => s.attendance.some((a) => after(s, a.createdAt)) && s.grades.some((g) => after(s, g.createdAt)) },
      { title: "Ask the Learning Assistant a course question", who: "Maya Fernandes", detail: "In the student app, ask “What's the difference between a for loop and a while loop?” and check the citations.", href: () => "/portal/learn", done: (s) => s.aiRuns.some((r) => r.agent === "learning") },
      {
        title: "Review the progress alert",
        who: "Marcus Feld",
        detail: "Open Jordan Pike's progress, run the Academic Progress Assistant and approve an intervention.",
        href: (s) => {
          const j = s.students.find((x) => x.firstName === "Jordan" && x.lastName === "Pike");
          return j ? `/console/students/${j.id}?tab=progress` : "/console/students";
        },
        done: (s) => s.aiRuns.some((r) => r.agent === "progress" && r.approval === "approved"),
      },
    ],
  },
  {
    key: "exceptions",
    title: "Exceptions and safeguards",
    blurb: "Clashes, incomplete applications, hand-offs and permissions.",
    steps: [
      {
        title: "Resolve two timetable clashes with the Timetable Assistant",
        who: "Marcus Feld",
        detail: "A room is double-booked and a lecturer is in two places. Ask the assistant, review its verified proposals, apply them.",
        href: () => "/console/timetable",
        done: (s) => timetableConflicts(s.slots, s.rooms, cohortSizes(s.students, s.cohorts)).length === 0,
      },
      {
        title: "Handle an incomplete application",
        who: "Leah Okafor",
        detail: "Kai Rahman's application is missing a transcript and a reference. The offer button is blocked by rules — request the documents instead.",
        href: (s) => {
          const k = s.applications.find((a) => a.applicant.firstName === "Kai" && a.applicant.lastName === "Rahman");
          return k ? `/console/admissions/${k.id}` : "/console/admissions";
        },
        done: (s) => s.applications.some((a) => a.applicant.firstName === "Kai" && a.applicant.lastName === "Rahman" && a.status === "Docs requested"),
      },
      { title: "Route an account question to finance", who: "Maya Fernandes", detail: "Ask the Fee Support Assistant “Can I split my next payment into two?” — it hands off instead of promising.", href: () => "/portal/fees", done: (s) => s.aiRuns.some((r) => r.agent === "fees" && r.output.handoff.needed) },
      { title: "See a confidential case stay restricted", who: "Marcus Feld", detail: "Open Support: wellbeing cases show as restricted for the coordinator. Switch to Grace Nakamura to see them.", href: () => "/console/support", done: (s) => s.audit.some((a) => a.action === "support.restricted_view") },
    ],
  },
  {
    key: "report",
    title: "Manager-level report",
    blurb: "Institution KPIs, export and AI oversight for leadership.",
    steps: [
      { title: "Review the institution dashboard", who: "Dana Whitfield", detail: "Admissions funnel, attendance, fees and support at a glance.", href: () => "/console", done: (s) => s.audit.some((a) => a.action === "dashboard.view" && after(s, a.createdAt)) },
      { title: "Open the KPI report and export it", who: "Dana Whitfield", detail: "Application completion, time to decision, attendance, submissions, fee collection and AI citation quality — export to CSV.", href: () => "/console/reports", done: (s) => s.audit.some((a) => a.action === "report.export") },
      { title: "Inspect AI activity and the audit trail", who: "Dana Whitfield", detail: "Every AI run is traced (model, latency, cost, validation, feedback) and every change is audited.", href: () => "/console/ai", done: (s) => s.audit.some((a) => a.action === "ai.activity_view") },
    ],
  },
];

export function DemoGuide() {
  const open = useStore((s) => s.guideOpen);
  const setOpen = useStore((s) => s.setGuide);
  const state = useStore();
  const router = useRouter();
  const path = usePathname();
  const raised = path.startsWith("/portal");
  const [active, setActive] = useState("primary");
  const [confirmReset, setConfirmReset] = useState(false);
  const scenario = SCENARIOS.find((x) => x.key === active)!;
  const progress = useMemo(() => SCENARIOS.map((sc) => sc.steps.filter((st) => st.done(state)).length), [state]);
  const nextIndex = scenario.steps.findIndex((st) => !st.done(state));

  const go = (step: Step) => {
    if (step.who === "Prospective student") state.signIn(null);
    else {
      const u = userByName(state, step.who);
      if (u && u.id !== state.userId) state.signIn(u.id);
    }
    router.push(step.href(state));
    setOpen(false);
    toast.info(`Now viewing as ${step.who}`);
  };

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        className={cx("fixed right-4 z-[65] inline-flex", raised ? "bottom-28 sm:bottom-4" : "bottom-4", " items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-pop transition hover:-translate-y-0.5 print:hidden")}
        aria-expanded={open}
      >
        <Compass className="h-4 w-4" />
        Demo guide
        <span className="rounded-full bg-white/15 px-1.5 text-[0.7rem] tabular-nums">
          {progress[0]}/{SCENARIOS[0].steps.length}
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[75]" role="dialog" aria-modal="true" aria-label="Demo guide">
          <div className="animate-fade absolute inset-0 bg-ink/20" onClick={() => setOpen(false)} />
          <aside className="animate-slide-in absolute inset-y-0 right-0 flex w-full max-w-[26rem] flex-col bg-white shadow-pop">
            <div className="paper-grain border-b border-line-2 px-5 pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[0.7rem] font-bold tracking-[0.14em] text-coral uppercase">Guided demo</p>
                  <h2 className="font-display text-2xl font-semibold">Tell the EduPilot story</h2>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close guide">
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-1.5">
                {SCENARIOS.map((sc, i) => (
                  <button key={sc.key} onClick={() => setActive(sc.key)} className={cx("rounded-xl border px-2.5 py-2 text-left transition", active === sc.key ? "border-brand bg-brand-tint" : "border-line bg-white hover:border-ink-3/30")}>
                    <span className="block text-[0.72rem] leading-tight font-bold text-ink">{sc.title}</span>
                    <span className="mt-1 block text-[0.68rem] text-ink-3 tabular-nums">
                      {progress[i]}/{sc.steps.length} done
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="scroll-thin flex-1 overflow-y-auto px-5 py-4">
              <p className="mb-4 text-sm text-ink-2">{scenario.blurb}</p>
              <ol className="space-y-2">
                {scenario.steps.map((st, i) => {
                  const done = st.done(state);
                  const isNext = i === nextIndex;
                  return (
                    <li key={st.title} className={cx("rounded-2xl border p-3.5 transition", isNext ? "border-brand/40 bg-brand-tint shadow-card" : "border-line-2")}>
                      <div className="flex gap-3">
                        {done ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-mint" /> : <Circle className={cx("mt-0.5 h-5 w-5 shrink-0", isNext ? "text-brand" : "text-line")} />}
                        <div className="min-w-0 flex-1">
                          <p className={cx("text-sm font-semibold", done ? "text-ink-3 line-through decoration-line" : "text-ink")}>{st.title}</p>
                          <p className="mt-0.5 text-[0.78rem] text-ink-3">{st.detail}</p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-[0.72rem] font-semibold text-ink-2">as {st.who}</span>
                            <Button size="sm" variant={isNext ? "primary" : "secondary"} onClick={() => go(st)}>
                              {done ? "Revisit" : "Go"} <ChevronRight className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-5 rounded-2xl bg-paper p-4 text-[0.8rem] text-ink-2">
                <p className="flex items-center gap-1.5 font-semibold text-ink">
                  <Sparkles className="h-4 w-4 text-coral" /> Presenter tip
                </p>
                <p className="mt-1">Steps tick off automatically from real records. Use the persona switcher in the top bar to show how each role sees — and is blocked from — different data.</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-line-2 px-5 py-3">
              <p className="text-[0.75rem] text-ink-3">Reset restores the seeded scenario.</p>
              <Button variant="secondary" size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setConfirmReset(true)}>
                Reset demo
              </Button>
            </div>
          </aside>
        </div>
      )}

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset the demo?"
        description="All changes in this browser — applications, marks, AI runs — are replaced with the original synthetic dataset."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                state.reset();
                setConfirmReset(false);
                setOpen(false);
                router.push("/");
                toast.success("Demo reset — the seeded scenario is ready.");
              }}
            >
              Reset demo
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">Each browser has its own isolated sandbox, so resetting here never affects anyone else's demo.</p>
      </Modal>
    </>
  );
}
