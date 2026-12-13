import type { DemoState } from "./types";
import { attendanceRate, invoiceBalance, invoiceStatus, PIPELINE, progressSnapshot } from "./rules";
import { addDays, avg, daysBetween, isoDate, startOfWeek, sum } from "./util";

export function funnel(s: DemoState) {
  const reached = (stage: string) => {
    const idx = PIPELINE.indexOf(stage as (typeof PIPELINE)[number]);
    return s.applications.filter((a) => {
      if (a.status === "Draft" || a.status === "Withdrawn") return false;
      if (a.status === "Rejected") return idx <= 1;
      const i = PIPELINE.indexOf(a.status as (typeof PIPELINE)[number]);
      // "Docs requested" is a side-track of review, count it as reaching review.
      const effective = a.status === "Docs requested" ? 1 : i;
      return effective >= idx;
    }).length;
  };
  return [
    { label: "Submitted", value: reached("Submitted") },
    { label: "In review", value: reached("Under review") },
    { label: "Offer made", value: reached("Offer made") },
    { label: "Accepted", value: reached("Accepted") },
    { label: "Enrolled", value: reached("Enrolled") },
  ];
}

export function attendanceByWeek(s: DemoState, weeks = 6) {
  const monday = startOfWeek(new Date());
  const out: { label: string; rate: number }[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const from = isoDate(addDays(monday, -7 * w));
    const to = isoDate(addDays(monday, -7 * w + 7));
    const recs = s.attendance.filter((a) => a.date >= from && a.date < to);
    if (recs.length) out.push({ label: w === 0 ? "This wk" : `Wk −${w}`, rate: attendanceRate(recs) });
  }
  return out;
}

export function feeSummary(s: DemoState) {
  const today = isoDate(new Date());
  const live = s.invoices.filter((i) => !i.cancelled);
  const dueNow = live.filter((i) => i.dueDate <= today);
  const billed = sum(dueNow.map((i) => i.amount - i.discount));
  const outstanding = sum(dueNow.map((i) => invoiceBalance(i, s.payments)));
  const collected = billed - outstanding;
  const statuses = live.map((i) => invoiceStatus(i, s.payments, today));
  const count = (k: string) => statuses.filter((x) => x === k).length;
  const upcoming = sum(live.filter((i) => i.dueDate > today).map((i) => invoiceBalance(i, s.payments)));
  return { billed, collected, outstanding, upcoming, rate: billed ? Math.round((collected / billed) * 1000) / 10 : 100, paid: count("Paid"), partially: count("Partially paid"), due: count("Due"), overdue: count("Overdue") };
}

export function atRisk(s: DemoState) {
  return s.students
    .filter((st) => st.status === "Active" && s.attendance.some((a) => a.studentId === st.id))
    .map((st) => ({ student: st, snap: progressSnapshot(s, st.id) }))
    .filter((x) => x.snap.risk !== "low")
    .sort((a, b) => (a.snap.risk === b.snap.risk ? a.snap.attendance - b.snap.attendance : a.snap.risk === "high" ? -1 : 1));
}

export function kpis(s: DemoState) {
  const started = s.applications.filter((a) => a.status !== "Withdrawn");
  const completed = started.filter((a) => a.status !== "Draft");
  const decided = s.applications.filter((a) => a.submittedAt && a.decidedAt);
  const ttd = avg(decided.map((a) => Math.max(0, daysBetween(a.submittedAt!, a.decidedAt!))));
  const today = isoDate(new Date());
  const pastAssignments = s.assignments.filter((a) => a.dueDate < today);
  let expected = 0;
  let submitted = 0;
  for (const a of pastAssignments) {
    const course = s.courses.find((c) => c.id === a.courseId)!;
    const roster = s.students.filter((st) => st.programId === course.programId && st.status === "Active" && s.cohorts.find((c) => c.id === st.cohortId)!.startDate < a.dueDate);
    expected += roster.length;
    submitted += s.submissions.filter((x) => x.assignmentId === a.id && x.status !== "Missing" && roster.some((r) => r.id === x.studentId)).length;
  }
  const grounded = s.aiRuns.filter((r) => r.agent === "learning" || r.agent === "admissions");
  const groundedOk = grounded.filter((r) => r.output.citations.length > 0 || r.output.handoff.needed);
  const rated = s.aiRuns.filter((r) => r.feedback);
  return {
    applicationCompletion: started.length ? Math.round((completed.length / started.length) * 1000) / 10 : 0,
    timeToDecision: Math.round(ttd * 10) / 10,
    attendance: attendanceRate(s.attendance.filter((a) => a.date >= isoDate(addDays(new Date(), -28)))),
    submissionRate: expected ? Math.round((submitted / expected) * 1000) / 10 : 0,
    feeCollection: feeSummary(s).rate,
    citationQuality: grounded.length ? Math.round((groundedOk.length / grounded.length) * 1000) / 10 : null,
    helpfulRate: rated.length ? Math.round((rated.filter((r) => r.feedback === "up").length / rated.length) * 1000) / 10 : null,
    aiRuns: s.aiRuns.length,
  };
}
