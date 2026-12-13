"use client";

import type { AgentKey, AiRunKind, DemoState, User } from "../types";
import { applicationChecklist, alternativesFor, attendanceRate, cohortSizes, courseGrade, invoiceBalance, invoiceStatus, progressSnapshot, timetableConflicts } from "../rules";
import { DAYS_SHORT, hhmm, money } from "../util";
import { retrieve, type AgentRequest, type AgentResponse, type Source, type TimetableOption } from "./shared";
import { AGENTS } from "./agents";
import { useStore } from "../store";

const PROCESS_SOURCE: Source = {
  id: "policy:admissions-process",
  title: "How to apply",
  body: "Applications are made online. Choose a programme, complete your personal details and previous study, write a personal statement and upload the required documents. After you submit, the admissions team reviews your application, usually within 10 working days. They may request more documents. If you receive an offer, accept it from your applicant portal; you are then enrolled into the next cohort and receive your student number, timetable and first invoice. Scholarships of 10–25% are considered automatically for applicants with strong previous results. Admissions decisions are always made by the admissions team.",
};

const PAYMENT_SOURCE: Source = {
  id: "policy:payments",
  title: "Payment methods and policies",
  body: "Tuition is billed in three instalments: 40% at the start of the cohort, 30% after 90 days and 30% after 180 days, plus a one-off registration fee of $250 due a week before the start date. Payments can be made by card, bank transfer or through an approved sponsor. Scholarships are applied as a discount on tuition instalments. Overdue balances receive email reminders. Requests for payment plans, extensions, refunds or waivers are reviewed by the finance team.",
};

export function programSources(state: DemoState): Source[] {
  return state.programs.map((p) => {
    const plan = state.feePlans.find((f) => f.programId === p.id);
    return {
      id: `program:${p.code}`,
      title: p.name,
      body: `${p.name} (${p.level}, ${p.faculty}). ${p.summary} Duration ${p.durationMonths} months, ${p.mode.toLowerCase()}. Intake: ${p.intake}. Entry requirements: ${p.requirements.join("; ")}. Minimum previous average: ${p.minGrade}%. Required documents: ${p.requiredDocs.join(", ")}. Annual tuition ${plan ? money(plan.tuition) : "TBC"} plus ${plan ? money(plan.registration) : "TBC"} registration. Careers: ${p.careers.join(", ")}.`,
    };
  });
}

export function buildRequest(state: DemoState, agent: AgentKey, question: string, opts: { applicationId?: string; courseId?: string; studentId?: string; viewer?: User | null; history?: AgentRequest["history"] } = {}): AgentRequest {
  if (agent === "admissions") {
    const sources = [PROCESS_SOURCE, ...programSources(state)];
    const context: Record<string, unknown> = { institution: state.settings.institution };
    if (opts.applicationId) {
      const app = state.applications.find((a) => a.id === opts.applicationId)!;
      const program = state.programs.find((p) => p.id === app.programId)!;
      context.application = { ref: app.ref, programme: program.name, status: app.status, applicant: app.applicant.firstName };
      context.checklist = applicationChecklist(app, state.documents.filter((d) => d.applicationId === app.id), program).map(({ item, ok, detail }) => ({ item, ok, detail }));
      return { agent, question, sources: [sources.find((s) => s.id === `program:${program.code}`)!, PROCESS_SOURCE], context, history: opts.history };
    }
    const top = retrieve(question, sources, 4);
    return { agent, question, sources: top.length ? top : sources.slice(0, 7), context, history: opts.history };
  }

  if (agent === "learning") {
    const course = state.courses.find((c) => c.id === opts.courseId)!;
    const docs = state.resources.filter((r) => r.courseId === course.id && r.approved).map((r) => ({ id: `res:${r.id.slice(0, 8)}`, title: r.title, body: r.body }));
    return { agent, question, sources: retrieve(question, docs, 3), context: { course: `${course.code} ${course.title}`, modules: course.modules.map((m) => m.title) }, history: opts.history };
  }

  if (agent === "progress") {
    const st = state.students.find((s) => s.id === opts.studentId)!;
    const snap = progressSnapshot(state, st.id);
    const courses = state.courses.filter((c) => c.programId === st.programId);
    const perCourse = courses.map((c) => {
      const slotIds = state.slots.filter((s) => s.courseId === c.id).map((s) => s.id);
      const recs = state.attendance.filter((a) => a.studentId === st.id && slotIds.includes(a.slotId));
      const g = courseGrade(c.id, st.id, state.assessments, state.grades);
      return { course: c.code, attendance: attendanceRate(recs), grade: g.percent };
    });
    const subs = state.submissions.filter((x) => x.studentId === st.id).map((x) => ({ assignment: state.assignments.find((a) => a.id === x.assignmentId)?.title, status: x.status, score: x.score }));
    const sources: Source[] = [
      { id: "record:attendance", title: "Attendance records", body: perCourse.map((p) => `${p.course}: ${p.attendance}%`).join("; ") },
      { id: "record:grades", title: "Recorded marks", body: perCourse.map((p) => `${p.course}: ${p.grade ?? "no marks yet"}${p.grade !== null ? "%" : ""}`).join("; ") },
      { id: "record:submissions", title: "Submissions", body: subs.map((x) => `${x.assignment}: ${x.status}${x.score !== null ? ` (${x.score})` : ""}`).join("; ") },
    ];
    return { agent, question, sources, context: { studentName: `${st.firstName} ${st.lastName}`, snapshot: { ...snap, overdueBalance: snap.overdueBalance > 0 }, perCourse } };
  }

  if (agent === "timetable") {
    const sizes = cohortSizes(state.students, state.cohorts);
    const conflicts = timetableConflicts(state.slots, state.rooms, sizes);
    const describe = (id: string) => {
      const s = state.slots.find((x) => x.id === id)!;
      const c = state.courses.find((x) => x.id === s.courseId)!;
      return `${c.code} ${s.kind} · ${DAYS_SHORT[s.day]} ${hhmm(s.start)}–${hhmm(s.end)} · ${state.rooms.find((r) => r.id === s.roomId)?.name} · ${state.users.find((u) => u.id === s.lecturerId)?.name} · ${state.cohorts.find((x) => x.id === s.cohortId)?.name}`;
    };
    const options: Record<string, TimetableOption[]> = {};
    for (const c of conflicts)
      for (const id of c.slotIds) {
        const slot = state.slots.find((x) => x.id === id)!;
        options[id] = alternativesFor(slot, state.slots, state.rooms, sizes, 5).map((o, index) => ({ index, day: o.day, start: o.start, roomId: o.roomId, label: `${DAYS_SHORT[o.day]} ${hhmm(o.start)} in ${state.rooms.find((r) => r.id === o.roomId)?.name}` }));
      }
    return {
      agent,
      question,
      sources: [{ id: "record:timetable", title: "Current timetable conflicts", body: conflicts.map((c) => `${c.kind}: ${c.slotIds.map(describe).join(" vs ")}`).join("\n") || "No conflicts" }],
      context: {
        conflicts: conflicts.map((c) => ({ kind: c.kind, detail: c.detail, sessions: c.slotIds.map((id) => ({ slot_id: id, description: describe(id) })), move: c.slotIds[c.slotIds.length - 1] })),
        options,
      },
    };
  }

  // fees
  const sources = [PAYMENT_SOURCE, ...state.feePlans.map((f) => {
    const p = state.programs.find((x) => x.id === f.programId)!;
    return { id: `fees:${p.code}`, title: `${p.name} fees`, body: `${p.name}: annual tuition ${money(f.tuition)}, registration ${money(f.registration)}. ${f.installments.map((i) => `${i.label}: ${Math.round(i.share * 100)}% (${money(f.tuition * i.share)}), due ${i.dueOffsetDays === 0 ? "at the cohort start" : `${i.dueOffsetDays} days after the start`}`).join("; ")}.` };
  })];
  const context: Record<string, unknown> = {};
  const viewerStudentId = opts.viewer?.studentId ?? (opts.viewer?.guardianId ? state.guardians.find((g) => g.id === opts.viewer!.guardianId)?.studentIds[0] : undefined) ?? (opts.viewer?.role === "finance" ? opts.studentId : undefined);
  if (viewerStudentId) {
    const st = state.students.find((s) => s.id === viewerStudentId)!;
    context.account = {
      student: `${st.firstName} ${st.lastName}`,
      scholarship: `${st.scholarship}%`,
      invoices: state.invoices.filter((i) => i.studentId === st.id).map((i) => ({ number: i.number, label: i.label, due: i.dueDate, amount: i.amount - i.discount, balance: invoiceBalance(i, state.payments), status: invoiceStatus(i, state.payments) })),
    };
    sources.push({ id: "record:account", title: "Your fee account", body: JSON.stringify(context.account) });
  }
  const st = viewerStudentId ? state.students.find((s) => s.id === viewerStudentId) : null;
  const ranked = retrieve(question, sources, 3);
  const withOwn = st ? [sources.find((s) => s.id === `fees:${state.programs.find((p) => p.id === st.programId)!.code}`)!, ...ranked] : ranked;
  const unique = [...new Map([...withOwn, PAYMENT_SOURCE, ...(viewerStudentId ? [sources[sources.length - 1]] : [])].map((s) => [s.id, s])).values()].slice(0, 6);
  return { agent, question, sources: unique, context };
}

/** Calls the agent API and records the run (with trace data) in the activity log. */
export async function runAgent(agent: AgentKey, question: string, opts: Parameters<typeof buildRequest>[3] & { subject?: string } = {}): Promise<{ runId: string; response: AgentResponse }> {
  const state = useStore.getState();
  const req = buildRequest(state, agent, question, opts);
  let response: AgentResponse;
  try {
    const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) });
    if (!res.ok) {
      const msg = (await res.json().catch(() => ({}))) as { message?: string };
      throw new Error(msg.message ?? `Request failed (${res.status})`);
    }
    response = (await res.json()) as AgentResponse;
  } catch (e) {
    // Network failure: answer locally with the same deterministic fallback.
    const { offlineAnswer, toOutput } = await import("./shared");
    const { output } = toOutput(agent, offlineAnswer(req), req.sources, req.context);
    response = { output, meta: { traceId: `tr_local_${Date.now().toString(36)}`, mode: "offline", model: "rules-fallback", latencyMs: 0, tokensIn: 0, tokensOut: 0, costUsd: 0, validation: "passed", reason: e instanceof Error ? e.message : "Network error" } };
  }
  const kind: AiRunKind = AGENTS[agent].approval ? "awaiting-approval" : response.output.handoff.needed ? "draft" : "suggestion";
  const runId = useStore.getState().recordAiRun({
    traceId: response.meta.traceId,
    agent,
    actorId: state.userId,
    prompt: question,
    output: response.output,
    mode: response.meta.mode,
    model: response.meta.model,
    latencyMs: response.meta.latencyMs,
    tokensIn: response.meta.tokensIn,
    tokensOut: response.meta.tokensOut,
    costUsd: response.meta.costUsd,
    validation: response.meta.validation,
    kind,
    error: response.meta.reason ?? null,
    subject: opts.subject ?? opts.studentId ?? opts.applicationId ?? opts.courseId,
  });
  return { runId, response };
}
