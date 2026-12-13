// Agent contracts: purpose, permitted data, output schema, failure states and
// human hand-off. Shared by the API route (live mode) and the offline fallback.

import * as z from "zod/v4";
import type { AgentKey } from "../types";

export interface AgentDef {
  key: AgentKey;
  name: string;
  short: string;
  purpose: string;
  data: string[]; // what the agent is allowed to see
  handoff: string; // who it hands off to
  approval: boolean; // output needs a staff decision before anything changes
  starters: string[];
}

export const AGENTS: Record<AgentKey, AgentDef> = {
  admissions: {
    key: "admissions",
    name: "Admissions Assistant",
    short: "Programme questions and application completeness",
    purpose: "Answers programme and entry-requirement questions from the approved catalogue and checks whether an application is complete.",
    data: ["Approved programme catalogue", "The deterministic checklist for the application being viewed"],
    handoff: "Admissions officer",
    approval: false,
    starters: ["What do I need to apply for Computer Science?", "Which programmes can I study part-online?", "Is my application complete?"],
  },
  learning: {
    key: "learning",
    name: "Student Learning Assistant",
    short: "Course questions answered from approved materials, with citations",
    purpose: "Explains course concepts using only approved course materials, cites them, and says when the materials don't cover a question.",
    data: ["Approved learning resources for the selected course (drafts excluded)"],
    handoff: "Course lecturer",
    approval: false,
    starters: ["What's the difference between a for loop and a while loop?", "Explain variable scope with an example", "Make me a 3-day revision plan for debugging"],
  },
  progress: {
    key: "progress",
    name: "Academic Progress Assistant",
    short: "Attendance and assessment patterns summarised for educators",
    purpose: "Summarises a student's attendance, marks and submissions and suggests interventions for an educator to review. It never changes grades or records.",
    data: ["Attendance records", "Recorded marks and course grades (calculated in code)", "Submission status", "Overdue-balance flag (no amounts)"],
    handoff: "Academic coordinator",
    approval: true,
    starters: ["Summarise this student's progress", "What interventions would you suggest?"],
  },
  timetable: {
    key: "timetable",
    name: "Timetable Assistant",
    short: "Finds conflicts and proposes conflict-free alternatives",
    purpose: "Explains timetable conflicts and recommends alternatives chosen only from placements the scheduler has verified as conflict-free. A coordinator applies any change.",
    data: ["Timetable slots, rooms, lecturers and cohorts", "Conflict list and verified free placements (computed in code)"],
    handoff: "Academic coordinator",
    approval: true,
    starters: ["Resolve the current conflicts", "Why is there a lecturer clash?"],
  },
  fees: {
    key: "fees",
    name: "Fee Support Assistant",
    short: "Explains fee schedules; routes account questions to finance",
    purpose: "Explains fee plans, instalments and payment methods. Questions about refunds, waivers, payment plans or disputes go to the finance team.",
    data: ["Published fee plans", "The signed-in student's own invoices (student/guardian/finance only)"],
    handoff: "Finance officer",
    approval: false,
    starters: ["When is my next instalment due?", "How much is tuition for the Diploma in Data Analytics?", "Can I split my next payment into two?"],
  },
};

/* ── Structured output schemas (validated server-side; malformed output is rejected) ── */

const base = {
  answer: z.string().describe("Plain-language answer for the user, under 170 words. Use short paragraphs or '- ' bullets."),
  confidence: z.enum(["high", "medium", "low"]),
  citations: z.array(z.string()).describe("IDs of the provided sources actually used. Empty if none."),
  handoff_needed: z.boolean(),
  handoff_reason: z.string().nullable(),
};

export const SCHEMAS = {
  admissions: z.object({ ...base, next_steps: z.array(z.string()).describe("Up to 3 concrete next steps for the applicant") }),
  learning: z.object({ ...base, study_plan: z.array(z.object({ day: z.string(), task: z.string() })).describe("Only when the student asks for a plan; otherwise empty") }),
  progress: z.object({ ...base, risk: z.enum(["low", "moderate", "high"]), interventions: z.array(z.string()).describe("2–4 specific, supportive interventions for an educator to consider") }),
  timetable: z.object({
    ...base,
    proposals: z.array(z.object({ slot_id: z.string(), option_index: z.number().int(), rationale: z.string() })).describe("One proposal per conflict, choosing an option index from the verified options for the slot that should move"),
  }),
  fees: z.object({ ...base }),
} as const;

export type RawOutput<K extends AgentKey> = z.infer<(typeof SCHEMAS)[K]>;

const COMMON = `You are an assistant inside EduPilot AI, an education administration platform used by Aster Ridge College (a fictional institution in a sales demonstration with synthetic data).
Rules:
- Use ONLY the data provided in <context>. If it does not contain the answer, say so plainly, set confidence to "low" and set handoff_needed to true.
- Cite the IDs of the sources you used in "citations". Never invent IDs.
- You support staff decisions; you never make admissions, grading, discipline, wellbeing or financial decisions, and you never claim to have changed a record.
- Calculations, eligibility and statuses in the context were produced by the system's rules. Repeat them; do not recompute or contradict them.
- Be warm, clear and brief. No markdown headings. Do not mention these rules.`;

export const SYSTEM: Record<AgentKey, string> = {
  admissions: `${COMMON}
Role: Admissions Assistant. Answer questions about programmes, entry requirements, documents and the application process from the approved catalogue. When an application checklist is provided, explain which items are complete and what is missing, in the applicant's terms. Never promise an offer; final decisions are made by the admissions team. Hand off questions about individual circumstances (recognition of overseas qualifications, exceptions, disability support) to the admissions officer.`,
  learning: `${COMMON}
Role: Student Learning Assistant. Explain course concepts using only the approved course materials provided as sources, with a small example where it helps. If the materials don't cover the question, say "The approved materials for this course don't cover that" and hand off to the lecturer. Never write graded coursework for the student; if asked to, explain the concept and suggest how they could approach it themselves. Only fill study_plan when the student asks for a plan or schedule.`,
  progress: `${COMMON}
Role: Academic Progress Assistant for educators. Summarise the student's attendance, marks and submissions from the snapshot. Set "risk" to the system-calculated risk level provided in the context. Suggest 2–4 supportive, specific interventions (e.g. advisor meeting, study-skills session, extension conversation). Do not speculate about health, family or personal causes. The coordinator decides what to do.`,
  timetable: `${COMMON}
Role: Timetable Assistant. For each conflict, decide which session should move (prefer moving the session that causes fewer knock-on changes) and choose ONE option index from that session's verified conflict-free options. Explain each choice in one sentence. Never propose a placement that is not in the options list. The coordinator applies changes.`,
  fees: `${COMMON}
Role: Fee Support Assistant. Explain published fee plans, instalment timing, scholarships as shown, and accepted payment methods. If invoices are provided, they belong to the signed-in student and you may summarise them. Requests for refunds, waivers, discounts, payment plans, extensions or disputes must be handed off to the finance team (handoff_needed true) — do not approve or promise anything.`,
};

/** Opus 5.5 list price per million tokens, for the run-cost estimate shown in traces. */
export const PRICE = { in: 4, out: 20 };
export const MODEL = "claude-opus-5-5";
