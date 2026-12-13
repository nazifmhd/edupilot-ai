// Deterministic business rules. Eligibility, status transitions, grade
// calculation, fee balances and timetable conflicts live here — never in the LLM.

import type {
  Application,
  ApplicationDocument,
  ApplicationStatus,
  Assessment,
  AttendanceRecord,
  Cohort,
  DemoState,
  FeePlan,
  Grade,
  Invoice,
  Payment,
  Program,
  Room,
  Student,
  Submission,
  TimetableSlot,
} from "./types";
import { addDays, avg, isoDate, sum } from "./util";

/* ───────────────────────── Admissions ───────────────────────── */

export const APPLICATION_FLOW: Record<ApplicationStatus, ApplicationStatus[]> = {
  Draft: ["Submitted", "Withdrawn"],
  Submitted: ["Under review", "Withdrawn"],
  "Under review": ["Docs requested", "Offer made", "Rejected"],
  "Docs requested": ["Under review", "Withdrawn"],
  "Offer made": ["Accepted", "Withdrawn"],
  Accepted: ["Enrolled", "Withdrawn"],
  Enrolled: [],
  Rejected: [],
  Withdrawn: [],
};

export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return APPLICATION_FLOW[from].includes(to);
}

export const PIPELINE: ApplicationStatus[] = ["Submitted", "Under review", "Docs requested", "Offer made", "Accepted", "Enrolled"];

export interface CheckItem {
  item: string;
  ok: boolean;
  detail: string;
  blocking: boolean;
}

/** Completeness and eligibility checklist used by staff, the applicant and the admissions assistant. */
export function applicationChecklist(app: Application, docs: ApplicationDocument[], program: Program): CheckItem[] {
  const a = app.applicant;
  const items: CheckItem[] = [
    { item: "Personal details", ok: Boolean(a.firstName && a.lastName && a.email && a.dob), detail: "Name, email and date of birth", blocking: true },
    { item: "Previous study", ok: Boolean(a.previousSchool) && a.previousAverage > 0, detail: a.previousSchool ? `${a.previousSchool} · average ${a.previousAverage}%` : "Not provided", blocking: true },
    {
      item: "Minimum entry grade",
      ok: a.previousAverage >= program.minGrade,
      detail: `${a.previousAverage}% against a ${program.minGrade}% minimum`,
      blocking: true,
    },
    { item: "Personal statement", ok: a.statement.trim().length >= 80, detail: a.statement.trim().length >= 80 ? `${a.statement.trim().split(/\s+/).length} words` : "At least 80 characters required", blocking: false },
  ];
  for (const type of program.requiredDocs) {
    const d = docs.find((x) => x.type === type);
    const status = d?.status ?? "Missing";
    items.push({
      item: type,
      ok: status === "Uploaded" || status === "Verified",
      detail: status === "Verified" ? "Verified by admissions" : status === "Uploaded" ? `Uploaded · awaiting verification` : status === "Rejected" ? `Rejected — ${d?.note || "re-upload needed"}` : "Not uploaded",
      blocking: true,
    });
  }
  return items;
}

export function completeness(items: CheckItem[]): number {
  return items.length ? Math.round((items.filter((i) => i.ok).length / items.length) * 100) : 0;
}

export function readyForOffer(app: Application, docs: ApplicationDocument[], program: Program): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  for (const c of applicationChecklist(app, docs, program)) if (c.blocking && !c.ok) reasons.push(`${c.item}: ${c.detail}`);
  for (const type of program.requiredDocs) {
    const d = docs.find((x) => x.type === type);
    if (d && d.status === "Uploaded") reasons.push(`${type}: uploaded but not yet verified`);
  }
  return { ok: reasons.length === 0, reasons };
}

export function seatsTaken(state: Pick<DemoState, "applications" | "students">, programId: string): number {
  const enrolled = state.students.filter((s) => s.programId === programId && s.status === "Active").length;
  const offers = state.applications.filter((a) => a.programId === programId && (a.status === "Offer made" || a.status === "Accepted")).length;
  return enrolled + offers;
}

/* ───────────────────────── Grades ───────────────────────── */

export const GRADE_BANDS = [
  { min: 85, letter: "A", label: "Distinction" },
  { min: 70, letter: "B", label: "Merit" },
  { min: 55, letter: "C", label: "Pass" },
  { min: 40, letter: "D", label: "Marginal pass" },
  { min: 0, letter: "F", label: "Fail" },
] as const;

export function letterFor(percent: number) {
  return GRADE_BANDS.find((b) => percent >= b.min) ?? GRADE_BANDS[GRADE_BANDS.length - 1];
}

/**
 * Weighted course grade from the assessments graded so far. Weights are
 * re-normalised over graded assessments, so a partial term still shows a fair %.
 */
export function courseGrade(courseId: string, studentId: string, assessments: Assessment[], grades: Grade[]): { percent: number | null; gradedWeight: number } {
  const relevant = assessments.filter((a) => a.courseId === courseId);
  let weighted = 0;
  let weight = 0;
  for (const a of relevant) {
    const g = grades.find((x) => x.assessmentId === a.id && x.studentId === studentId);
    if (!g) continue;
    weighted += (g.score / a.maxScore) * 100 * a.weight;
    weight += a.weight;
  }
  if (weight === 0) return { percent: null, gradedWeight: 0 };
  return { percent: Math.round((weighted / weight) * 10) / 10, gradedWeight: weight };
}

export function rubricTotal(rubric: { points: number }[]): number {
  return sum(rubric.map((r) => r.points));
}

/* ───────────────────────── Attendance ───────────────────────── */

export function attendanceRate(records: AttendanceRecord[]): number {
  if (!records.length) return 100;
  const attended = records.filter((r) => r.status === "Present" || r.status === "Late" || r.status === "Excused").length;
  return Math.round((attended / records.length) * 1000) / 10;
}

/* ───────────────────────── Fees ───────────────────────── */

export type InvoiceStatus = "Paid" | "Partially paid" | "Due" | "Overdue" | "Cancelled";

export function invoiceBalance(inv: Invoice, payments: Payment[]): number {
  const paid = sum(payments.filter((p) => p.invoiceId === inv.id).map((p) => p.amount));
  return Math.max(0, Math.round((inv.amount - inv.discount - paid) * 100) / 100);
}

export function invoiceStatus(inv: Invoice, payments: Payment[], today = isoDate(new Date())): InvoiceStatus {
  if (inv.cancelled) return "Cancelled";
  const balance = invoiceBalance(inv, payments);
  if (balance <= 0) return "Paid";
  const paid = inv.amount - inv.discount - balance;
  if (inv.dueDate < today) return "Overdue";
  return paid > 0 ? "Partially paid" : "Due";
}

/** Builds the invoice schedule for a new enrolment, applying any scholarship to tuition. */
export function buildInvoices(plan: FeePlan, studentId: string, startDate: string, scholarshipPct: number, numberBase: number) {
  const out: Omit<Invoice, "id" | "workspaceId" | "createdAt" | "updatedAt">[] = [];
  out.push({
    number: `INV-${numberBase}`,
    studentId,
    feePlanId: plan.id,
    label: "Registration fee",
    amount: plan.registration,
    discount: 0,
    dueDate: isoDate(addDays(startDate, -7)),
    issuedAt: new Date().toISOString(),
    cancelled: false,
  });
  plan.installments.forEach((ins, i) => {
    const amount = Math.round(plan.tuition * ins.share);
    out.push({
      number: `INV-${numberBase + i + 1}`,
      studentId,
      feePlanId: plan.id,
      label: ins.label,
      amount,
      discount: Math.round((amount * scholarshipPct) / 100),
      dueDate: isoDate(addDays(startDate, ins.dueOffsetDays)),
      issuedAt: new Date().toISOString(),
      cancelled: false,
    });
  });
  return out;
}

/* ───────────────────────── Timetable ───────────────────────── */

export interface Conflict {
  id: string;
  kind: "Room double-booked" | "Lecturer clash" | "Cohort clash" | "Room too small";
  slotIds: string[];
  detail: string;
}

const overlaps = (a: TimetableSlot, b: TimetableSlot) => a.day === b.day && a.start < b.end && b.start < a.end;

export function timetableConflicts(slots: TimetableSlot[], rooms: Room[], cohortSizes: Map<string, number>): Conflict[] {
  const out: Conflict[] = [];
  const roomName = (id: string) => rooms.find((r) => r.id === id)?.name ?? "room";
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];
      if (!overlaps(a, b)) continue;
      if (a.roomId === b.roomId) out.push({ id: `room-${a.id}-${b.id}`, kind: "Room double-booked", slotIds: [a.id, b.id], detail: `${roomName(a.roomId)} has two classes at the same time` });
      if (a.lecturerId === b.lecturerId) out.push({ id: `lect-${a.id}-${b.id}`, kind: "Lecturer clash", slotIds: [a.id, b.id], detail: "Same lecturer is timetabled in two classes at once" });
      if (a.cohortId === b.cohortId) out.push({ id: `coh-${a.id}-${b.id}`, kind: "Cohort clash", slotIds: [a.id, b.id], detail: "Same cohort has two classes at once" });
    }
  }
  for (const s of slots) {
    const room = rooms.find((r) => r.id === s.roomId);
    const size = cohortSizes.get(s.cohortId) ?? 0;
    if (room && size > room.capacity) out.push({ id: `cap-${s.id}`, kind: "Room too small", slotIds: [s.id], detail: `${room.name} seats ${room.capacity}, cohort has ${size}` });
  }
  return out;
}

/** All conflict-free placements for a slot (same duration), best first: same day, then nearby times. */
export function alternativesFor(slot: TimetableSlot, slots: TimetableSlot[], rooms: Room[], cohortSizes: Map<string, number>, limit = 8) {
  const duration = slot.end - slot.start;
  const others = slots.filter((s) => s.id !== slot.id);
  const size = cohortSizes.get(slot.cohortId) ?? 0;
  const options: { day: number; start: number; roomId: string; score: number }[] = [];
  for (let day = 0; day < 5; day++) {
    for (let start = 8 * 60; start + duration <= 18 * 60; start += 30) {
      for (const room of rooms) {
        if (room.capacity < size) continue;
        const candidate: TimetableSlot = { ...slot, day, start, end: start + duration, roomId: room.id };
        const clash = others.some((o) => overlaps(o, candidate) && (o.roomId === room.id || o.lecturerId === slot.lecturerId || o.cohortId === slot.cohortId));
        if (clash) continue;
        const score = (day === slot.day ? 0 : 100) + Math.abs(start - slot.start) / 30 + (room.id === slot.roomId ? 0 : 3) + (room.kind === rooms.find((r) => r.id === slot.roomId)?.kind ? 0 : 6);
        options.push({ day, start, roomId: room.id, score });
      }
    }
  }
  return options.sort((a, b) => a.score - b.score).slice(0, limit);
}

export function isPlacementFree(slot: TimetableSlot, placement: { day: number; start: number; roomId: string }, slots: TimetableSlot[], rooms: Room[], cohortSizes: Map<string, number>): boolean {
  return alternativesFor(slot, slots, rooms, cohortSizes, 10_000).some((o) => o.day === placement.day && o.start === placement.start && o.roomId === placement.roomId);
}

export function cohortSizes(students: Student[], cohorts: Cohort[]): Map<string, number> {
  return new Map(cohorts.map((c) => [c.id, students.filter((s) => s.cohortId === c.id && s.status === "Active").length]));
}

/* ───────────────────────── Progress & interventions ───────────────────────── */

export interface ProgressSnapshot {
  attendance: number;
  average: number | null;
  missing: number;
  late: number;
  overdueBalance: number;
  flags: string[];
  risk: "low" | "moderate" | "high";
}

export function progressSnapshot(state: DemoState, studentId: string): ProgressSnapshot {
  const student = state.students.find((s) => s.id === studentId);
  const att = attendanceRate(state.attendance.filter((a) => a.studentId === studentId));
  const courses = state.courses.filter((c) => c.programId === student?.programId);
  const percents = courses.map((c) => courseGrade(c.id, studentId, state.assessments, state.grades).percent).filter((p): p is number => p !== null);
  const average = percents.length ? Math.round(avg(percents) * 10) / 10 : null;
  const subs: Submission[] = state.submissions.filter((s) => s.studentId === studentId);
  const missing = subs.filter((s) => s.status === "Missing").length;
  const late = subs.filter((s) => s.status === "Late").length;
  const today = isoDate(new Date());
  const overdueBalance = sum(
    state.invoices.filter((i) => i.studentId === studentId && invoiceStatus(i, state.payments, today) === "Overdue").map((i) => invoiceBalance(i, state.payments)),
  );
  const flags: string[] = [];
  if (att < 75) flags.push(`Attendance ${att}% (below 75%)`);
  else if (att < 85) flags.push(`Attendance ${att}% (below 85%)`);
  if (average !== null && average < 50) flags.push(`Average ${average}% (below 50%)`);
  if (missing >= 2) flags.push(`${missing} missing submissions`);
  else if (missing === 1) flags.push("1 missing submission");
  if (overdueBalance > 0) flags.push("Overdue fee balance");
  const score = (att < 75 ? 2 : att < 85 ? 1 : 0) + (average !== null && average < 50 ? 2 : average !== null && average < 60 ? 1 : 0) + (missing >= 2 ? 2 : missing === 1 ? 1 : 0);
  const risk = score >= 3 ? "high" : score >= 1 ? "moderate" : "low";
  return { attendance: att, average, missing, late, overdueBalance, flags, risk };
}
