// Request/response contract between the UI and /api/ai, plus retrieval and the
// deterministic offline fallback (used when no API key is set, or the model is
// unavailable, times out or returns output that fails validation).

import type { AgentKey, AgentOutput, Citation } from "../types";
import type { RawOutput } from "./agents";

export interface Source {
  id: string;
  title: string;
  body: string;
}

export interface TimetableOption {
  index: number;
  day: number;
  start: number;
  roomId: string;
  label: string;
}

export interface AgentRequest {
  agent: AgentKey;
  question: string;
  sources: Source[];
  context: Record<string, unknown>;
  history?: { role: "user" | "assistant"; content: string }[];
}

export interface AgentResponse {
  output: AgentOutput;
  meta: {
    traceId: string;
    mode: "live" | "offline";
    model: string;
    latencyMs: number;
    tokensIn: number;
    tokensOut: number;
    costUsd: number;
    validation: "passed" | "repaired" | "failed";
    reason?: string;
  };
}

/* ── Retrieval: simple, transparent keyword scoring over approved material ── */

const STOP = new Set("a an the and or but of to in on for with is are was were be been it this that what how why when which who do does did can could should would i me my you your we our they their from at by as into about than then there here not no yes please explain tell give make plan revision revise day days week help quick simple example".split(" "));

export function terms(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t))
    .map((t) => t.replace(/(ing|ed)$/, "").replace(/(ss)$|s$/, "$1"))
    .filter((t) => t.length > 2 && !STOP.has(t));
}

export function score(query: string, doc: Source): number {
  const q = new Set(terms(query));
  if (!q.size) return 0;
  const words = terms(doc.title + " " + doc.title + " " + doc.body);
  let hits = 0;
  for (const w of words) if (q.has(w)) hits++;
  const covered = [...q].filter((t) => words.includes(t)).length;
  return covered * 3 + Math.min(hits, 12) * 0.5;
}

export function retrieve(query: string, docs: Source[], k = 4): Source[] {
  return docs
    .map((d) => ({ d, s: score(query, d) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, k)
    .map((x) => x.d);
}

/** Share of the question's key terms that a source covers (0–1). */
export function coverage(query: string, doc: Source): number {
  const q = new Set(terms(query));
  if (!q.size) return 0;
  const words = new Set(terms(doc.title + " " + doc.body));
  return [...q].filter((t) => words.has(t)).length / q.size;
}

/** Retrieval for the offline answerer: only sources that cover at least half the question. */
function confident(query: string, docs: Source[], k: number): Source[] {
  return retrieve(query, docs, k).filter((d) => coverage(query, d) >= 0.5);
}

const EXCEPTION_WORDS = /(lower|waive|exception|exempt|special case|hold (a|my) (seat|place)|recogni[sz]e|overseas|foreign|disabilit|accessibility need|appeal)/i;

/* ── Offline fallback (deterministic) ── */

const ACCOUNT_WORDS = /(refund|waive|waiver|discount|split|instal?ment plan|payment plan|extend|extension|dispute|hardship|delay|cancel|reduce|late fee|defer)/i;

function sentences(text: string, n: number) {
  return (text.match(/[^.!?]+[.!?]+/g) ?? [text]).slice(0, n).join(" ").trim();
}

/** The n sentences of a source most relevant to the question, kept in their original order. */
function relevantSentences(text: string, question: string, n: number) {
  const all = (text.match(/[^.!?]+[.!?]+/g) ?? [text]).map((t) => t.trim());
  const q = new Set(terms(question));
  const scored = all.map((t, i) => ({ t, i, s: terms(t).filter((w) => q.has(w)).length }));
  const best = scored.filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, n);
  return (best.length ? best.sort((a, b) => a.i - b.i) : scored.slice(0, n)).map((x) => x.t).join(" ");
}

export function offlineAnswer(req: AgentRequest): RawOutput<AgentKey> & Record<string, unknown> {
  const { agent, question, sources, context } = req;
  const base = { citations: [] as string[], handoff_needed: false, handoff_reason: null as string | null };

  if (agent === "learning") {
    const top = confident(question, sources, 2);
    if (!top.length)
      return { ...base, answer: "The approved materials for this course don't cover that question. I've flagged it so your lecturer can help.", confidence: "low", handoff_needed: true, handoff_reason: "Not covered by approved course materials", study_plan: [] };
    const wantsPlan = /plan|schedule|revis/i.test(question);
    return {
      ...base,
      answer: `${relevantSentences(top[0].body, question, 4)}${top[1] ? `\n\nRelated: ${relevantSentences(top[1].body, question, 1)}` : ""}`,
      confidence: top.length > 1 ? "medium" : "low",
      citations: top.map((t) => t.id),
      study_plan: wantsPlan ? top.slice(0, 2).flatMap((t, i) => [{ day: `Day ${i * 2 + 1}`, task: `Re-read "${t.title}" and summarise it in five bullet points` }, { day: `Day ${i * 2 + 2}`, task: `Write and test two small examples from "${t.title}"` }]).concat([{ day: "Day 5", task: "Ask your lecturer about anything still unclear" }]) : [],
    };
  }

  if (agent === "admissions") {
    const checklist = context.checklist as { item: string; ok: boolean; detail: string }[] | undefined;
    if (checklist && /complete|missing|status|my application|ready/i.test(question)) {
      const missing = checklist.filter((c) => !c.ok);
      return {
        ...base,
        answer: missing.length ? `Your application is ${Math.round(((checklist.length - missing.length) / checklist.length) * 100)}% complete. Still needed:\n${missing.map((m) => `- ${m.item}: ${m.detail}`).join("\n")}` : "Everything on the checklist is complete. The admissions team will review your application and contact you.",
        confidence: "high",
        citations: sources.slice(0, 1).map((s) => s.id),
        next_steps: missing.length ? missing.slice(0, 3).map((m) => `Provide: ${m.item}`) : ["Wait for the admissions review", "Check your email for updates"],
      };
    }
    if (EXCEPTION_WORDS.test(question))
      return { ...base, answer: "That depends on your individual circumstances, so an admissions officer needs to review it. I've passed your question on — they'll reply by email.", confidence: "low", handoff_needed: true, handoff_reason: "Individual circumstances or exception request", next_steps: ["Wait for the admissions team to reply"] };
    const top = confident(question, sources, 2);
    if (!top.length)
      return { ...base, answer: "I couldn't find that in the programme catalogue. An admissions officer can help with individual questions.", confidence: "low", handoff_needed: true, handoff_reason: "Not covered by the catalogue", next_steps: ["Ask the admissions team"] };
    return { ...base, answer: sentences(top[0].body, 5), confidence: "medium", citations: top.map((t) => t.id), next_steps: ["Start an application", "Prepare the listed documents"] };
  }

  if (agent === "progress") {
    const snap = context.snapshot as { attendance: number; average: number | null; missing: number; flags: string[]; risk: "low" | "moderate" | "high" };
    const name = String(context.studentName ?? "The student");
    const interventions: string[] = [];
    if (snap.attendance < 85) interventions.push("Advisor check-in about attendance this week");
    if (snap.average !== null && snap.average < 55) interventions.push("Refer to a study-skills session and offer course tutoring");
    if (snap.missing > 0) interventions.push(`Agree a catch-up plan for ${snap.missing} missing submission${snap.missing > 1 ? "s" : ""}`);
    if (snap.flags.some((f) => f.includes("fee"))) interventions.push("Signpost the finance team for a payment conversation");
    if (!interventions.length) interventions.push("No action needed — recognise good progress in the next advising session");
    return {
      ...base,
      answer: `${name}: attendance ${snap.attendance}%, current average ${snap.average ?? "not yet available"}${snap.average !== null ? "%" : ""}, ${snap.missing} missing submission${snap.missing === 1 ? "" : "s"}. ${snap.flags.length ? `Flags: ${snap.flags.join("; ")}.` : "No flags raised."}`,
      confidence: "high",
      citations: sources.map((s) => s.id),
      risk: snap.risk,
      interventions: interventions.slice(0, 4),
    };
  }

  if (agent === "timetable") {
    const conflicts = (context.conflicts ?? []) as { kind: string; move: string; detail: string }[];
    const options = (context.options ?? {}) as Record<string, TimetableOption[]>;
    const proposals = conflicts
      .filter((c) => options[c.move]?.length)
      .map((c) => ({ slot_id: c.move, option_index: 0, rationale: `Resolves the ${c.kind.toLowerCase()} with the nearest verified free placement (${options[c.move][0].label}).` }));
    return {
      ...base,
      answer: conflicts.length ? `I found ${conflicts.length} conflict${conflicts.length > 1 ? "s" : ""}. For each, I've picked the closest placement the scheduler verified as conflict-free. Review and apply below.` : "There are no timetable conflicts right now.",
      confidence: conflicts.length ? "medium" : "high",
      proposals,
    };
  }

  // fees
  if (ACCOUNT_WORDS.test(question))
    return { ...base, answer: "Requests about payment plans, extensions, refunds or waivers are decided by the finance team. I've prepared a hand-off so they can review your account.", confidence: "high", handoff_needed: true, handoff_reason: "Account-specific request" };
  const top = confident(question, sources, 2);
  return top.length
    ? { ...base, answer: sentences(top[0].body, 5), confidence: "medium", citations: top.map((t) => t.id) }
    : { ...base, answer: "I couldn't find that in the published fee information. The finance team can help.", confidence: "low", handoff_needed: true, handoff_reason: "Not covered by fee information" };
}

/** Maps raw schema output to the app's AgentOutput, keeping only citations that exist. */
export function toOutput(agent: AgentKey, raw: Record<string, unknown>, sources: Source[], context: Record<string, unknown>): { output: AgentOutput; repaired: boolean } {
  let repaired = false;
  const known = new Map(sources.map((s) => [s.id, s.title]));
  const cited = (raw.citations as string[]) ?? [];
  const citations: Citation[] = cited.filter((id) => known.has(id)).map((id) => ({ id, title: known.get(id)! }));
  if (citations.length !== cited.length) repaired = true;
  const output: AgentOutput = {
    answer: String(raw.answer ?? ""),
    confidence: (raw.confidence as AgentOutput["confidence"]) ?? "low",
    citations,
    handoff: { needed: Boolean(raw.handoff_needed), to: raw.handoff_needed ? HANDOFF_TO[agent] : null, reason: (raw.handoff_reason as string) ?? null },
  };
  if (agent === "progress") {
    // The risk level is decided by rules, not by the model.
    const ruleRisk = (context.snapshot as { risk: AgentOutput["risk"] }).risk;
    if (raw.risk !== ruleRisk) repaired = true;
    output.risk = ruleRisk;
    output.interventions = (raw.interventions as string[]) ?? [];
  }
  if (agent === "admissions") output.checklist = (context.checklist as AgentOutput["checklist"]) ?? undefined;
  if (agent === "learning") output.studyPlan = (raw.study_plan as AgentOutput["studyPlan"]) ?? [];
  if (agent === "timetable") {
    const options = (context.options ?? {}) as Record<string, TimetableOption[]>;
    const proposals: NonNullable<AgentOutput["proposals"]> = [];
    for (const p of (raw.proposals as { slot_id: string; option_index: number; rationale: string }[]) ?? []) {
      const opt = options[p.slot_id]?.[p.option_index];
      if (!opt) {
        repaired = true; // proposal outside the verified options is dropped
        continue;
      }
      proposals.push({ slotId: p.slot_id, day: opt.day, start: opt.start, roomId: opt.roomId, rationale: p.rationale });
    }
    output.proposals = proposals;
  }
  return { output, repaired };
}

export const HANDOFF_TO: Record<AgentKey, string> = {
  admissions: "Admissions officer",
  learning: "Course lecturer",
  progress: "Academic coordinator",
  timetable: "Academic coordinator",
  fees: "Finance officer",
};
