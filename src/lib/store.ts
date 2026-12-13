"use client";

// The demo's "API": a persisted, per-browser sandbox. Every mutating action
// authorises the current user first (independently of what the UI shows),
// applies deterministic rules and writes an audit event.

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type {
  AiRun,
  Applicant,
  Application,
  ApplicationStatus,
  AttendanceStatus,
  CaseCategory,
  DemoState,
  DocStatus,
  DocType,
  Invoice,
  Notification,
  Payment,
  Settings,
  Student,
  SupportCase,
  TimetableSlot,
  User,
} from "./types";
import { STATE_VERSION, createSeed } from "./seed";
import { can, PermissionError, type Permission } from "./rbac";
import { alternativesFor, applicationChecklist, buildInvoices, canTransition, cohortSizes, invoiceBalance, isPlacementFree, readyForOffer } from "./rules";
import { isoDate, uuid } from "./util";

export interface Session {
  userId: string | null;
  applicantAppIds: string[]; // applications started in this browser (public applicant)
  guideOpen: boolean;
}

interface Actions {
  signIn(userId: string | null): void;
  setGuide(open: boolean): void;
  reset(): void;
  log(action: string, entity: string, detail: string): void;
  updateSettings(patch: Partial<Settings>): void;

  // Admissions
  startApplication(programId: string, applicant: Applicant): string;
  updateApplicant(appId: string, patch: Partial<Applicant>): void;
  uploadDocument(appId: string, type: DocType, fileName: string): void;
  submitApplication(appId: string): void;
  reviewDocument(docId: string, status: DocStatus, note?: string): void;
  transitionApplication(appId: string, to: ApplicationStatus, note?: string, scholarship?: number): void;
  acceptOffer(appId: string): void;
  enrollApplicant(appId: string): string;

  // Timetable
  moveSlot(slotId: string, placement: { day: number; start: number; roomId: string }, via?: string): void;
  generateTimetable(cohortId: string): number;

  // Teaching
  saveRegister(slotId: string, date: string, entries: { studentId: string; status: AttendanceStatus; reason: string }[]): { absent: number; notified: number };
  saveGrades(assessmentId: string, entries: { studentId: string; score: number }[]): void;
  gradeSubmission(submissionId: string, score: number, feedback: string): void;
  submitAssignment(assignmentId: string, text: string): void;
  createAssignment(courseId: string, title: string, brief: string, dueDate: string): void;

  // Finance
  recordPayment(invoiceId: string, amount: number, method: Payment["method"]): void;
  sendReminder(invoiceId: string): void;

  // Support
  createCase(input: { studentId: string | null; category: CaseCategory; subject: string; description: string; priority: SupportCase["priority"]; confidential?: boolean; applicationId?: string | null }): string;
  updateCase(caseId: string, patch: Partial<Pick<SupportCase, "status" | "assigneeId" | "priority">>, note?: string): void;
  bookAppointment(input: { studentId: string; staffId: string; start: string; kind: "Advising" | "Wellbeing" | "Finance" | "Academic"; caseId?: string | null }): void;

  // AI
  recordAiRun(run: Omit<AiRun, "id" | "workspaceId" | "createdAt" | "updatedAt" | "approval" | "feedback"> & { approval?: AiRun["approval"] }): string;
  setRunFeedback(runId: string, feedback: "up" | "down"): void;
  resolveRun(runId: string, approval: "approved" | "dismissed"): void;
}

export type Store = DemoState & Session & Actions & { hydrated: boolean };

const now = () => new Date().toISOString();
const baseRec = (ws: string) => ({ id: uuid(), workspaceId: ws, createdAt: now(), updatedAt: now(), deletedAt: null });

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      const me = (): User | null => {
        const s = get();
        return s.users.find((u) => u.id === s.userId) ?? null;
      };
      const authorize = (perm: Permission) => {
        if (!can(me(), perm)) throw new PermissionError(perm);
      };
      const audit = (action: string, entity: string, entityId: string | null, detail: string) => {
        const s = get();
        set({ audit: [{ ...baseRec(s.workspaceId), actorId: s.userId, action, entity, entityId, detail }, ...s.audit].slice(0, 400) });
      };
      const notify = (n: Omit<Notification, "id" | "workspaceId" | "createdAt" | "updatedAt" | "status">) => {
        const s = get();
        set({ notifications: [{ ...baseRec(s.workspaceId), ...n, status: "Simulated" as const }, ...s.notifications].slice(0, 300) });
      };
      const patchApp = (appId: string, patch: Partial<Application>) =>
        set((s) => ({ applications: s.applications.map((a) => (a.id === appId ? { ...a, ...patch, updatedAt: now() } : a)) }));
      const ownsApplicant = (appId: string) => get().applicantAppIds.includes(appId);

      return {
        ...createSeed(),
        userId: null,
        applicantAppIds: [],
        guideOpen: false,
        hydrated: false,

        signIn(userId) {
          set({ userId });
          if (userId) audit("session.sign_in", "user", userId, `Signed in as ${get().users.find((u) => u.id === userId)?.name}`);
        },
        setGuide(open) {
          set({ guideOpen: open });
        },
        log(action, entity, detail) {
          audit(action, entity, null, detail);
        },
        reset() {
          const keepUser = get().users.find((u) => u.id === get().userId);
          const fresh = createSeed();
          const sameUser = keepUser ? fresh.users.find((u) => u.name === keepUser.name)?.id ?? null : null;
          set({ ...fresh, userId: sameUser, applicantAppIds: [] });
          audit("demo.reset", "workspace", null, "Demo reset to the seeded scenario");
        },
        updateSettings(patch) {
          authorize("settings.manage");
          set((s) => ({ settings: { ...s.settings, ...patch } }));
          audit("settings.update", "settings", null, `Updated branding: ${Object.keys(patch).join(", ")}`);
        },

        /* ── Admissions ── */
        startApplication(programId, applicant) {
          const s = get();
          const program = s.programs.find((p) => p.id === programId);
          if (!program) throw new Error("Programme not found");
          const app: Application = {
            ...baseRec(s.workspaceId),
            ref: `APP-${1100 + s.applications.length + Math.floor(Math.random() * 50)}`,
            programId,
            applicant,
            status: "Draft",
            submittedAt: null,
            decidedAt: null,
            reviewerId: null,
            decisionNote: "",
            source: "Website",
            scholarship: 0,
            studentId: null,
            demo: true,
          };
          const docs = program.requiredDocs.map((type) => ({ ...baseRec(s.workspaceId), applicationId: app.id, type, fileName: null, status: "Missing" as const, note: "" }));
          set({ applications: [app, ...s.applications], documents: [...docs, ...s.documents], applicantAppIds: [app.id, ...s.applicantAppIds] });
          audit("application.create", "application", app.id, `Applicant started ${app.ref} for ${program.code}`);
          return app.id;
        },
        updateApplicant(appId, patch) {
          const app = get().applications.find((a) => a.id === appId);
          if (!app) throw new Error("Application not found");
          if (!ownsApplicant(appId) && !can(me(), "admissions.manage")) throw new PermissionError("admissions.manage");
          if (app.status !== "Draft" && app.status !== "Docs requested" && !can(me(), "admissions.manage")) throw new Error("Application is locked after submission");
          patchApp(appId, { applicant: { ...app.applicant, ...patch } });
        },
        uploadDocument(appId, type, fileName) {
          const s = get();
          if (!ownsApplicant(appId) && !can(me(), "admissions.manage")) throw new PermissionError("admissions.manage");
          set({ documents: s.documents.map((d) => (d.applicationId === appId && d.type === type ? { ...d, fileName, status: "Uploaded", note: "", updatedAt: now() } : d)) });
          audit("document.upload", "application", appId, `${type} uploaded (${fileName})`);
        },
        submitApplication(appId) {
          const s = get();
          const app = s.applications.find((a) => a.id === appId)!;
          if (!ownsApplicant(appId) && !can(me(), "admissions.manage")) throw new PermissionError("admissions.manage");
          const program = s.programs.find((p) => p.id === app.programId)!;
          const list = applicationChecklist(app, s.documents.filter((d) => d.applicationId === appId), program);
          const personal = list.find((i) => i.item === "Personal details")!;
          if (!personal.ok) throw new Error("Complete your personal details before submitting");
          if (app.status === "Docs requested") {
            patchApp(appId, { status: "Under review" });
            audit("application.resubmit", "application", appId, `${app.ref} documents re-submitted`);
            return;
          }
          if (!canTransition(app.status, "Submitted")) throw new Error(`Cannot submit from ${app.status}`);
          patchApp(appId, { status: "Submitted", submittedAt: now() });
          notify({ channel: "Email", to: app.applicant.email, subject: `We received your application ${app.ref}`, body: `Thank you for applying to ${program.name}. We'll review it and be in touch.`, related: "admissions" });
          audit("application.submit", "application", appId, `${app.ref} submitted`);
        },
        reviewDocument(docId, status, note = "") {
          authorize("admissions.manage");
          const doc = get().documents.find((d) => d.id === docId)!;
          set((s) => ({ documents: s.documents.map((d) => (d.id === docId ? { ...d, status, note, updatedAt: now() } : d)) }));
          audit("document.review", "application", doc.applicationId, `${doc.type} marked ${status}${note ? ` — ${note}` : ""}`);
        },
        transitionApplication(appId, to, note = "", scholarship) {
          authorize("admissions.manage");
          const s = get();
          const app = s.applications.find((a) => a.id === appId)!;
          if (!canTransition(app.status, to)) throw new Error(`Cannot move from ${app.status} to ${to}`);
          const program = s.programs.find((p) => p.id === app.programId)!;
          if (to === "Offer made") {
            const ready = readyForOffer(app, s.documents.filter((d) => d.applicationId === appId), program);
            if (!ready.ok) throw new Error(`Not ready for an offer: ${ready.reasons[0]}`);
          }
          patchApp(appId, {
            status: to,
            reviewerId: me()?.id ?? app.reviewerId,
            decisionNote: note || app.decisionNote,
            decidedAt: to === "Offer made" || to === "Rejected" ? now() : app.decidedAt,
            scholarship: scholarship ?? app.scholarship,
          });
          if (to === "Offer made") notify({ channel: "Email", to: app.applicant.email, subject: `Your offer for ${program.name}`, body: `Congratulations ${app.applicant.firstName} — you have an offer for ${program.name}${scholarship ? ` with a ${scholarship}% scholarship` : ""}. Accept it from your applicant portal.`, related: "admissions" });
          if (to === "Docs requested") notify({ channel: "Email", to: app.applicant.email, subject: `Action needed on ${app.ref}`, body: note || "Please upload the missing documents in your applicant portal.", related: "admissions" });
          if (to === "Rejected") notify({ channel: "Email", to: app.applicant.email, subject: `Update on your application ${app.ref}`, body: note || "Thank you for applying. We are unable to offer you a place this intake.", related: "admissions" });
          audit(`application.${to.toLowerCase().replace(/\s+/g, "_")}`, "application", appId, `${app.ref}: ${app.status} → ${to}${note ? ` — ${note}` : ""}`);
        },
        acceptOffer(appId) {
          const app = get().applications.find((a) => a.id === appId)!;
          if (!ownsApplicant(appId) && !can(me(), "admissions.manage")) throw new PermissionError("admissions.manage");
          if (!canTransition(app.status, "Accepted")) throw new Error(`Cannot accept from ${app.status}`);
          patchApp(appId, { status: "Accepted" });
          audit("application.accept", "application", appId, `${app.ref} offer accepted`);
        },
        enrollApplicant(appId) {
          authorize("admissions.manage");
          const s = get();
          const app = s.applications.find((a) => a.id === appId)!;
          if (!canTransition(app.status, "Enrolled")) throw new Error(`Only accepted offers can be enrolled (currently ${app.status})`);
          const program = s.programs.find((p) => p.id === app.programId)!;
          const cohort = s.cohorts.filter((c) => c.programId === program.id).sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
          const seq = s.students.length + 1;
          const student: Student = {
            ...baseRec(s.workspaceId),
            studentNo: `AR${cohort.startDate.slice(2, 4)}-${String(seq).padStart(4, "0")}`,
            firstName: app.applicant.firstName,
            lastName: app.applicant.lastName,
            email: `${app.applicant.firstName}.${app.applicant.lastName}`.toLowerCase().replace(/[^a-z.]/g, "") + "@student.asterridge.example",
            phone: app.applicant.phone,
            dob: app.applicant.dob,
            programId: program.id,
            cohortId: cohort.id,
            status: "Active",
            enrolledAt: isoDate(new Date()),
            guardianIds: [],
            hue: Math.floor(Math.random() * 360),
            scholarship: app.scholarship,
            history: [{ year: String(new Date().getFullYear()), detail: `Admitted via ${app.ref} · previous study ${app.applicant.previousSchool} (${app.applicant.previousAverage}%)` }],
          };
          const plan = s.feePlans.find((f) => f.programId === program.id)!;
          const invoices: Invoice[] = buildInvoices(plan, student.id, cohort.startDate, app.scholarship, 27000 + s.invoices.length).map((b) => ({ ...baseRec(s.workspaceId), ...b }));
          set({
            students: [student, ...s.students],
            enrollments: [{ ...baseRec(s.workspaceId), studentId: student.id, programId: program.id, cohortId: cohort.id, startDate: cohort.startDate, status: "Active", applicationId: app.id }, ...s.enrollments],
            invoices: [...invoices, ...s.invoices],
          });
          patchApp(appId, { status: "Enrolled", studentId: student.id });
          notify({ channel: "Email", to: app.applicant.email, subject: `Welcome to ${s.settings.institution}`, body: `You are enrolled in ${cohort.name}. Your student number is ${student.studentNo}. Your first invoice is ready in the student portal.`, related: "admissions" });
          audit("enrollment.create", "student", student.id, `${app.ref} enrolled as ${student.studentNo} in ${cohort.name}; ${invoices.length} invoices issued`);
          return student.id;
        },

        /* ── Timetable ── */
        moveSlot(slotId, placement, via) {
          authorize("timetable.manage");
          const s = get();
          const slot = s.slots.find((x) => x.id === slotId)!;
          const sizes = cohortSizes(s.students, s.cohorts);
          if (!isPlacementFree(slot, placement, s.slots, s.rooms, sizes)) throw new Error("That placement would create a new conflict");
          set({ slots: s.slots.map((x) => (x.id === slotId ? { ...x, ...placement, end: placement.start + (slot.end - slot.start), updatedAt: now() } : x)) });
          const course = s.courses.find((c) => c.id === slot.courseId);
          audit("timetable.move", "timetable_slot", slotId, `${course?.code} ${slot.kind} moved${via ? ` (${via})` : ""}`);
        },
        generateTimetable(cohortId) {
          authorize("timetable.manage");
          const s = get();
          const cohort = s.cohorts.find((c) => c.id === cohortId)!;
          if (s.slots.some((x) => x.cohortId === cohortId)) throw new Error("This cohort already has a timetable");
          const courses = s.courses.filter((c) => c.programId === cohort.programId);
          const sizes = cohortSizes(s.students, s.cohorts);
          const created: TimetableSlot[] = [];
          let pool = [...s.slots];
          courses.forEach((course, i) => {
            for (const [kind, minutes] of [["Lecture", 90], ["Tutorial", 60]] as const) {
              const draft: TimetableSlot = { ...baseRec(s.workspaceId), courseId: course.id, cohortId, roomId: s.rooms[0].id, lecturerId: course.lecturerId, day: (i * 2 + (kind === "Lecture" ? 0 : 2)) % 5, start: 9 * 60 + i * 60, end: 9 * 60 + i * 60 + minutes, kind };
              const rooms = s.rooms.filter((r) => (kind === "Lecture" ? r.kind === "Lecture hall" || r.name === "Room 204" : r.kind === "Seminar room"));
              const best = alternativesFor(draft, pool.concat(draft), rooms, sizes, 1)[0];
              if (!best) continue;
              const slot = { ...draft, day: best.day, start: best.start, end: best.start + minutes, roomId: best.roomId };
              created.push(slot);
              pool = [...pool, slot];
            }
          });
          set({ slots: [...s.slots, ...created] });
          audit("timetable.generate", "cohort", cohortId, `Generated ${created.length} conflict-free weekly sessions for ${cohort.name}`);
          return created.length;
        },

        /* ── Teaching ── */
        saveRegister(slotId, date, entries) {
          authorize("attendance.record");
          const s = get();
          const slot = s.slots.find((x) => x.id === slotId)!;
          const user = me()!;
          if (user.role === "lecturer" && slot.lecturerId !== user.id) throw new PermissionError("attendance.record");
          const course = s.courses.find((c) => c.id === slot.courseId)!;
          const kept = s.attendance.filter((a) => !(a.slotId === slotId && a.date === date));
          const records = entries.map((e) => ({ ...baseRec(s.workspaceId), slotId, date, studentId: e.studentId, status: e.status, reason: e.reason, recordedBy: user.id }));
          set({ attendance: [...kept, ...records] });
          let notified = 0;
          for (const e of entries.filter((x) => x.status === "Absent")) {
            const st = s.students.find((x) => x.id === e.studentId);
            for (const g of s.guardians.filter((g) => st?.guardianIds.includes(g.id) && g.notify)) {
              notify({ channel: "SMS", to: g.phone, subject: "Absence notice", body: `${st!.firstName} ${st!.lastName} was marked absent from ${course.code} ${slot.kind} on ${date}.`, related: "attendance" });
              notified++;
            }
          }
          audit("attendance.record", "attendance", slotId, `${course.code} ${slot.kind} register for ${date}: ${entries.filter((e) => e.status === "Absent").length} absent, ${notified} guardian notices`);
          return { absent: entries.filter((x) => x.status === "Absent").length, notified };
        },
        saveGrades(assessmentId, entries) {
          authorize("grades.record");
          const s = get();
          const assessment = s.assessments.find((a) => a.id === assessmentId)!;
          const course = s.courses.find((c) => c.id === assessment.courseId)!;
          const user = me()!;
          if (user.role === "lecturer" && course.lecturerId !== user.id) throw new PermissionError("grades.record");
          for (const e of entries) if (!(e.score >= 0 && e.score <= assessment.maxScore)) throw new Error(`Scores must be between 0 and ${assessment.maxScore}`);
          const ids = new Set(entries.map((e) => e.studentId));
          const kept = s.grades.filter((g) => !(g.assessmentId === assessmentId && ids.has(g.studentId)));
          set({ grades: [...kept, ...entries.map((e) => ({ ...baseRec(s.workspaceId), assessmentId, studentId: e.studentId, score: e.score, recordedBy: user.id }))] });
          audit("grades.record", "assessment", assessmentId, `${course.code} ${assessment.title}: ${entries.length} marks saved`);
        },
        gradeSubmission(submissionId, score, feedback) {
          authorize("grades.record");
          const s = get();
          const sub = s.submissions.find((x) => x.id === submissionId)!;
          const assignment = s.assignments.find((a) => a.id === sub.assignmentId)!;
          if (score < 0 || score > assignment.maxScore) throw new Error(`Score must be between 0 and ${assignment.maxScore}`);
          set({ submissions: s.submissions.map((x) => (x.id === submissionId ? { ...x, score, feedback, status: "Graded", updatedAt: now() } : x)) });
          audit("submission.grade", "submission", submissionId, `${assignment.title}: ${score}/${assignment.maxScore}`);
        },
        submitAssignment(assignmentId, text) {
          const s = get();
          const user = me();
          if (!user?.studentId) throw new PermissionError("learning.view");
          const assignment = s.assignments.find((a) => a.id === assignmentId)!;
          const late = assignment.dueDate < isoDate(new Date());
          const existing = s.submissions.find((x) => x.assignmentId === assignmentId && x.studentId === user.studentId);
          if (existing && existing.status === "Graded") throw new Error("This assignment has already been graded");
          const rec = { ...(existing ?? baseRec(s.workspaceId)), assignmentId, studentId: user.studentId, submittedAt: now(), status: (late ? "Late" : "Submitted") as "Late" | "Submitted", score: null, feedback: "", text, updatedAt: now() };
          set({ submissions: existing ? s.submissions.map((x) => (x.id === existing.id ? rec : x)) : [rec, ...s.submissions] });
          audit("submission.create", "submission", rec.id, `${assignment.title} submitted${late ? " (late)" : ""}`);
        },
        createAssignment(courseId, title, brief, dueDate) {
          authorize("learning.manage");
          const s = get();
          const course = s.courses.find((c) => c.id === courseId)!;
          const user = me()!;
          if (user.role === "lecturer" && course.lecturerId !== user.id) throw new PermissionError("learning.manage");
          const a = { ...baseRec(s.workspaceId), courseId, title, brief, dueDate, maxScore: 100, rubric: [{ criterion: "Correctness", points: 50 }, { criterion: "Clarity", points: 30 }, { criterion: "Presentation", points: 20 }] };
          set({ assignments: [a, ...s.assignments] });
          audit("assignment.create", "assignment", a.id, `${course.code}: ${title} (due ${dueDate})`);
        },

        /* ── Finance ── */
        recordPayment(invoiceId, amount, method) {
          authorize("finance.manage");
          const s = get();
          const inv = s.invoices.find((i) => i.id === invoiceId)!;
          const balance = invoiceBalance(inv, s.payments);
          if (!(amount > 0)) throw new Error("Enter an amount greater than zero");
          if (amount > balance) throw new Error(`Amount exceeds the balance of ${balance}`);
          const p: Payment = { ...baseRec(s.workspaceId), invoiceId, studentId: inv.studentId, amount, method, reference: `PAY-${Math.floor(100000 + Math.random() * 899999)}`, paidAt: now(), recordedBy: s.userId! };
          set({ payments: [p, ...s.payments] });
          audit("payment.record", "invoice", invoiceId, `${inv.number}: ${amount} received by ${method}`);
        },
        sendReminder(invoiceId) {
          authorize("finance.manage");
          const s = get();
          const inv = s.invoices.find((i) => i.id === invoiceId)!;
          const st = s.students.find((x) => x.id === inv.studentId)!;
          notify({ channel: "Email", to: st.email, subject: `Payment reminder — ${inv.number}`, body: `This is a reminder that ${inv.label} has an outstanding balance of ${invoiceBalance(inv, s.payments)}.`, related: "finance" });
          audit("invoice.reminder", "invoice", invoiceId, `Reminder sent for ${inv.number}`);
        },

        /* ── Support ── */
        createCase(input) {
          const s = get();
          const user = me();
          const isOwnStudent = user?.role === "student" && user.studentId === input.studentId;
          if (!isOwnStudent && !can(user, "support.manage") && user?.role !== "guardian") throw new PermissionError("support.manage");
          const assignee = input.category === "Wellbeing" ? s.users.find((u) => u.role === "counsellor") : input.category === "Financial" ? s.users.find((u) => u.role === "finance") : input.category === "Admissions" ? s.users.find((u) => u.role === "admissions") : s.users.find((u) => u.role === "coordinator");
          const c: SupportCase = { ...baseRec(s.workspaceId), ref: `CASE-${400 + s.cases.length}`, studentId: input.studentId, applicationId: input.applicationId ?? null, category: input.category, subject: input.subject, description: input.description, status: "Open", priority: input.priority, assigneeId: assignee?.id ?? null, confidential: input.confidential ?? input.category === "Wellbeing", notes: [] };
          set({ cases: [c, ...s.cases] });
          audit("case.create", "support_case", c.id, `${c.ref} (${c.category}) opened`);
          return c.id;
        },
        updateCase(caseId, patch, note) {
          authorize("support.manage");
          const s = get();
          const c = s.cases.find((x) => x.id === caseId)!;
          if (c.confidential && !can(me(), "support.confidential")) throw new PermissionError("support.confidential");
          set({ cases: s.cases.map((x) => (x.id === caseId ? { ...x, ...patch, notes: note ? [...x.notes, { at: now(), by: s.userId!, text: note }] : x.notes, updatedAt: now() } : x)) });
          audit("case.update", "support_case", caseId, `${c.ref}${patch.status ? ` → ${patch.status}` : ""}${note ? " · note added" : ""}`);
        },
        bookAppointment(input) {
          const s = get();
          const user = me();
          if (!can(user, "support.manage") && !(user?.role === "student" && user.studentId === input.studentId)) throw new PermissionError("support.manage");
          const a = { ...baseRec(s.workspaceId), studentId: input.studentId, staffId: input.staffId, caseId: input.caseId ?? null, start: input.start, minutes: 30, kind: input.kind, status: "Booked" as const };
          set({ appointments: [a, ...s.appointments] });
          audit("appointment.book", "appointment", a.id, `${input.kind} appointment booked`);
        },

        /* ── AI runs ── */
        recordAiRun(run) {
          const s = get();
          const rec: AiRun = { ...baseRec(s.workspaceId), approval: run.approval ?? (run.kind === "awaiting-approval" ? "pending" : null), feedback: null, ...run };
          set({ aiRuns: [rec, ...s.aiRuns].slice(0, 200) });
          return rec.id;
        },
        setRunFeedback(runId, feedback) {
          set((s) => ({ aiRuns: s.aiRuns.map((r) => (r.id === runId ? { ...r, feedback } : r)) }));
          audit("ai.feedback", "ai_run", runId, `Feedback: ${feedback === "up" ? "helpful" : "not helpful"}`);
        },
        resolveRun(runId, approval) {
          authorize("ai.approve");
          set((s) => ({ aiRuns: s.aiRuns.map((r) => (r.id === runId ? { ...r, approval, kind: approval === "approved" ? "completed" : r.kind } : r)) }));
          audit(`ai.${approval}`, "ai_run", runId, `AI recommendation ${approval}`);
        },
      };
    },
    {
      name: "edupilot-demo",
      version: STATE_VERSION,
      storage: createJSONStorage(() => ({
        getItem: (k) => {
          try {
            return localStorage.getItem(k);
          } catch {
            return null;
          }
        },
        setItem: (k, v) => {
          try {
            localStorage.setItem(k, v);
          } catch {
            /* storage full or blocked: the demo keeps working in memory */
          }
        },
        removeItem: (k) => {
          try {
            localStorage.removeItem(k);
          } catch {
            /* ignore */
          }
        },
      })),
      partialize: (s) => {
        const { hydrated: _h, ...rest } = s;
        void _h;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== "function")) as Partial<Store>;
      },
      // A stored sandbox from an older build is replaced by a fresh seed.
      migrate: () => ({ ...createSeed(), userId: null, applicantAppIds: [], guideOpen: false }) as unknown as Store,
    },
  ),
);

export function useMe(): User | null {
  return useStore((s) => s.users.find((u) => u.id === s.userId) ?? null);
}

/** Runs a store action and turns permission/rule errors into a toast-friendly message. */
export function attempt<T>(fn: () => T): { ok: true; value: T } | { ok: false; error: string } {
  try {
    return { ok: true, value: fn() };
  } catch (e) {
    if (e instanceof PermissionError) return { ok: false, error: "You don't have permission to do that (blocked by the server-side check)." };
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}
