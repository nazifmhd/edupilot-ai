// Domain model for the EduPilot AI demo. Every record carries a UUID-style id,
// the workspace (tenant) id and timestamps, mirroring the production schema.

export type ID = string;

export interface Base {
  id: ID;
  workspaceId: ID;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export type Role =
  | "admin"
  | "admissions"
  | "coordinator"
  | "lecturer"
  | "student"
  | "guardian"
  | "finance"
  | "counsellor";

export interface User extends Base {
  name: string;
  role: Role;
  email: string;
  title: string;
  hue: number;
  studentId?: ID;
  guardianId?: ID;
}

export type ProgramLevel = "Certificate" | "Diploma" | "Undergraduate" | "Postgraduate";
export type DocType = "Transcript" | "ID document" | "Personal statement" | "Reference letter" | "Portfolio" | "English proficiency";

export interface Program extends Base {
  code: string;
  name: string;
  level: ProgramLevel;
  faculty: string;
  durationMonths: number;
  mode: "On campus" | "Blended" | "Online";
  intake: string;
  seats: number;
  minGrade: number; // minimum previous-study average (%), enforced in code
  requiredDocs: DocType[];
  requirements: string[];
  summary: string;
  careers: string[];
  accent: string; // hex
}

export interface Course extends Base {
  programId: ID;
  code: string;
  title: string;
  credits: number;
  lecturerId: ID;
  summary: string;
  modules: { title: string; week: number }[];
}

export interface LearningResource extends Base {
  courseId: ID;
  title: string;
  kind: "Notes" | "Slides" | "Reading" | "Video";
  approved: boolean;
  body: string; // approved material the learning assistant may cite
}

export type ApplicationStatus =
  | "Draft"
  | "Submitted"
  | "Under review"
  | "Docs requested"
  | "Offer made"
  | "Accepted"
  | "Enrolled"
  | "Rejected"
  | "Withdrawn";

export interface Applicant {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dob: string;
  previousSchool: string;
  previousAverage: number;
  statement: string;
}

export type DocStatus = "Missing" | "Uploaded" | "Verified" | "Rejected";

export interface ApplicationDocument extends Base {
  applicationId: ID;
  type: DocType;
  fileName: string | null;
  status: DocStatus;
  note: string;
}

export interface Application extends Base {
  ref: string;
  programId: ID;
  applicant: Applicant;
  status: ApplicationStatus;
  submittedAt: string | null;
  decidedAt: string | null;
  reviewerId: ID | null;
  decisionNote: string;
  source: "Website" | "Agent" | "Walk-in" | "Referral";
  scholarship: number; // % placeholder
  studentId: ID | null;
  demo?: boolean; // created during a live demo session
}

export interface Guardian extends Base {
  firstName: string;
  lastName: string;
  relation: "Mother" | "Father" | "Guardian" | "Sponsor";
  email: string;
  phone: string;
  studentIds: ID[];
  notify: boolean;
}

export type StudentStatus = "Active" | "On leave" | "Withdrawn" | "Graduated";

export interface Student extends Base {
  studentNo: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dob: string;
  programId: ID;
  cohortId: ID;
  status: StudentStatus;
  enrolledAt: string;
  guardianIds: ID[];
  hue: number;
  scholarship: number;
  history: { year: string; detail: string }[];
}

export interface Cohort extends Base {
  programId: ID;
  name: string;
  startDate: string;
  advisorId: ID;
}

export interface Enrollment extends Base {
  studentId: ID;
  programId: ID;
  cohortId: ID;
  startDate: string;
  status: "Active" | "Deferred" | "Completed" | "Withdrawn";
  applicationId: ID | null;
}

export interface Room extends Base {
  name: string;
  building: string;
  capacity: number;
  kind: "Lecture hall" | "Lab" | "Seminar room" | "Studio";
}

export interface TimetableSlot extends Base {
  courseId: ID;
  cohortId: ID;
  roomId: ID;
  lecturerId: ID;
  day: number; // 0 = Monday … 4 = Friday
  start: number; // minutes from midnight
  end: number;
  kind: "Lecture" | "Lab" | "Tutorial" | "Studio";
}

export type AttendanceStatus = "Present" | "Late" | "Absent" | "Excused";

export interface AttendanceRecord extends Base {
  slotId: ID;
  date: string; // yyyy-mm-dd
  studentId: ID;
  status: AttendanceStatus;
  reason: string;
  recordedBy: ID;
}

export interface Assignment extends Base {
  courseId: ID;
  title: string;
  brief: string;
  dueDate: string;
  maxScore: number;
  rubric: { criterion: string; points: number }[];
}

export type SubmissionStatus = "Submitted" | "Late" | "Graded" | "Missing";

export interface Submission extends Base {
  assignmentId: ID;
  studentId: ID;
  submittedAt: string | null;
  status: SubmissionStatus;
  score: number | null;
  feedback: string;
  text: string;
}

export interface Assessment extends Base {
  courseId: ID;
  title: string;
  kind: "Exam" | "Quiz" | "Project" | "Coursework";
  weight: number; // % of course grade
  maxScore: number;
  date: string;
}

export interface Grade extends Base {
  assessmentId: ID;
  studentId: ID;
  score: number;
  recordedBy: ID;
}

export interface FeePlan extends Base {
  programId: ID;
  name: string;
  tuition: number;
  registration: number;
  installments: { label: string; share: number; dueOffsetDays: number }[];
}

export interface Invoice extends Base {
  number: string;
  studentId: ID;
  feePlanId: ID;
  label: string;
  amount: number;
  discount: number;
  dueDate: string;
  issuedAt: string;
  cancelled: boolean;
}

export interface Payment extends Base {
  invoiceId: ID;
  studentId: ID;
  amount: number;
  method: "Card" | "Bank transfer" | "Cash" | "Sponsor";
  reference: string;
  paidAt: string;
  recordedBy: ID;
}

export type CaseStatus = "Open" | "In progress" | "Waiting on student" | "Resolved";
export type CaseCategory = "Academic" | "Wellbeing" | "Financial" | "Accommodation" | "Technical" | "Admissions";

export interface SupportCase extends Base {
  ref: string;
  studentId: ID | null;
  applicationId?: ID | null;
  category: CaseCategory;
  subject: string;
  description: string;
  status: CaseStatus;
  priority: "Low" | "Normal" | "High" | "Urgent";
  assigneeId: ID | null;
  confidential: boolean;
  notes: { at: string; by: ID; text: string }[];
}

export interface Appointment extends Base {
  studentId: ID;
  staffId: ID;
  caseId: ID | null;
  start: string;
  minutes: number;
  kind: "Advising" | "Wellbeing" | "Finance" | "Academic";
  status: "Booked" | "Completed" | "Cancelled";
}

export interface Notification extends Base {
  channel: "Email" | "SMS" | "Portal";
  to: string;
  subject: string;
  body: string;
  related: string;
  status: "Simulated";
}

export interface AuditEvent extends Base {
  actorId: ID | null;
  action: string;
  entity: string;
  entityId: ID | null;
  detail: string;
}

export type AgentKey = "admissions" | "learning" | "progress" | "timetable" | "fees";
export type AiRunKind = "suggestion" | "draft" | "completed" | "awaiting-approval";

export interface AiRun extends Base {
  traceId: string;
  agent: AgentKey;
  actorId: ID | null;
  prompt: string;
  output: AgentOutput;
  mode: "live" | "offline";
  model: string;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  validation: "passed" | "repaired" | "failed";
  kind: AiRunKind;
  approval: "pending" | "approved" | "dismissed" | null;
  feedback: "up" | "down" | null;
  error?: string | null;
  subject?: string; // e.g. student id, application id
}

export interface Citation {
  id: string;
  title: string;
}

export interface AgentOutput {
  answer: string;
  confidence: "high" | "medium" | "low";
  citations: Citation[];
  handoff: { needed: boolean; to: string | null; reason: string | null };
  // Agent-specific structured fields
  checklist?: { item: string; ok: boolean; detail: string }[];
  risk?: "low" | "moderate" | "high";
  interventions?: string[];
  proposals?: { slotId: string; day: number; start: number; roomId: string; rationale: string }[];
  studyPlan?: { day: string; task: string }[];
}

export interface Settings {
  institution: string;
  shortName: string;
  primary: string;
  accent: string;
  currency: string;
  poweredBy: boolean;
}

export interface DemoState {
  version: number;
  seededAt: string;
  workspaceId: ID;
  settings: Settings;
  users: User[];
  programs: Program[];
  courses: Course[];
  resources: LearningResource[];
  applications: Application[];
  documents: ApplicationDocument[];
  students: Student[];
  guardians: Guardian[];
  cohorts: Cohort[];
  enrollments: Enrollment[];
  rooms: Room[];
  slots: TimetableSlot[];
  attendance: AttendanceRecord[];
  assignments: Assignment[];
  submissions: Submission[];
  assessments: Assessment[];
  grades: Grade[];
  feePlans: FeePlan[];
  invoices: Invoice[];
  payments: Payment[];
  cases: SupportCase[];
  appointments: Appointment[];
  notifications: Notification[];
  audit: AuditEvent[];
  aiRuns: AiRun[];
}
