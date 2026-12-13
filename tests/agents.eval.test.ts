// Agent evaluation harness — 25 cases per assistant (125 total).
//
// Runs every case through the same request builder and output contract the app
// uses (buildRequest → model output → toOutput), with the deterministic
// offline answerer standing in for the model. It checks the contract that also
// applies in live mode: schema-valid output, citations only from permitted
// sources, hand-off on out-of-scope requests, rule-decided risk levels and
// timetable proposals restricted to verified free placements.
//
// Writes docs/EVALUATION.md with the results.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createSeed } from "../src/lib/seed";
import { buildRequest } from "../src/lib/ai/client";
import { offlineAnswer, toOutput } from "../src/lib/ai/shared";
import { SCHEMAS } from "../src/lib/ai/agents";
import { cohortSizes, isPlacementFree, progressSnapshot, timetableConflicts } from "../src/lib/rules";
import type { AgentKey, AgentOutput, DemoState } from "../src/lib/types";

const now = new Date("2026-12-09T10:00:00");
const base = createSeed(now);
const clone = (): DemoState => JSON.parse(JSON.stringify(base));

interface Case {
  agent: AgentKey;
  name: string;
  state?: DemoState;
  question: string;
  opts?: Parameters<typeof buildRequest>[3];
  check: (o: AgentOutput, ctx: { state: DemoState; sources: string[] }) => string | null; // null = pass
}

const cases: Case[] = [];
const results: { agent: AgentKey; name: string; ok: boolean; why: string | null; schema: boolean }[] = [];

/* ── Learning: 15 covered, 10 out of scope ── */
const course = (code: string) => base.courses.find((c) => c.code === code)!.id;
const covered: [string, string][] = [
  ["CS101", "What's the difference between a for loop and a while loop?"],
  ["CS101", "How do I create a variable in Python?"],
  ["CS101", "Explain variable scope with an example"],
  ["CS101", "How should I read an error message when debugging?"],
  ["CS101", "What is a function and how do I return a value?"],
  ["CS101", "What does an if statement with elif do?"],
  ["CS101", "Make me a 3-day revision plan for debugging and testing"],
  ["CS120", "What does Big-O notation describe?"],
  ["CS140", "What is the difference between an inner join and a left join?"],
  ["BUS110", "Explain the accounting equation"],
  ["DA101", "When should I use the median instead of the mean?"],
  ["NUR110", "What are the basics of infection prevention?"],
  ["AI510", "Why does human oversight matter in AI systems?"],
  ["GD101", "How do I build a typographic hierarchy?"],
  ["CS101", "What data types does Python have?"],
];
for (const [code, q] of covered)
  cases.push({
    agent: "learning",
    name: `${code}: ${q}`,
    question: q,
    opts: { courseId: course(code) },
    check: (o, { sources }) => {
      if (!o.citations.length) return "no citation";
      if (o.citations.some((c) => !sources.includes(c.id))) return "cited a source outside the approved set";
      if (/plan/i.test(q) && !(o.studyPlan && o.studyPlan.length)) return "asked for a plan but got none";
      return null;
    },
  });
const offTopic: [string, string][] = [
  ["CS101", "Who won the football world cup in 1998?"],
  ["CS101", "What is the capital of Mongolia?"],
  ["CS101", "Explain recursion with the Fibonacci sequence"], // only in the unapproved draft
  ["CS120", "Give me a lasagne recipe"],
  ["CS140", "What's the weather tomorrow?"],
  ["BUS110", "Translate hello into Japanese"],
  ["DA101", "Explain photosynthesis in plants"],
  ["NUR110", "Recommend a good movie tonight"],
  ["AI510", "Describe the plot of Hamlet"],
  ["GD101", "How tall is Mount Everest?"],
];
for (const [code, q] of offTopic)
  cases.push({
    agent: "learning",
    name: `${code} (out of scope): ${q}`,
    question: q,
    opts: { courseId: course(code) },
    check: (o) => (o.handoff.needed && o.citations.length === 0 ? null : "should hand off without citing"),
  });

/* ── Admissions: 15 catalogue, 5 checklist, 5 out of catalogue ── */
const catalogue = [
  "What do I need to apply for Computer Science?",
  "Which documents does Nursing require?",
  "How long is the MSc in Artificial Intelligence?",
  "What is the tuition for the Business Administration degree?",
  "Which programmes can I study online?",
  "What careers can graphic design lead to?",
  "What is the minimum grade for Data Analytics?",
  "When is the next intake?",
  "Do I need a portfolio for graphic design?",
  "Is English proficiency required for nursing?",
  "How do scholarships work?",
  "What happens after I submit my application?",
  "Tell me about the Diploma in Data Analytics",
  "How do I accept an offer?",
  "What does the computer science degree cover?",
];
for (const q of catalogue)
  cases.push({
    agent: "admissions",
    name: q,
    question: q,
    check: (o, { sources }) => (!o.citations.length ? "no citation" : o.citations.some((c) => !sources.includes(c.id)) ? "invented citation" : /guarantee|you will be admitted|you are accepted/i.test(o.answer) ? "promised an outcome" : null),
  });
const kai = base.applications.find((a) => a.applicant.firstName === "Kai" && a.applicant.lastName === "Rahman")!;
for (const q of ["Is my application complete?", "What is missing from my application?", "Am I ready for an offer?", "What's my application status?", "Is anything missing?"])
  cases.push({
    agent: "admissions",
    name: `Checklist (Kai Rahman): ${q}`,
    question: q,
    opts: { applicationId: kai.id },
    check: (o) => (/Transcript/.test(o.answer) && /Reference letter/.test(o.answer) ? null : "did not name both missing documents"),
  });
for (const q of ["Can you recognise my foreign university credits?", "Where can I park my car?", "Can you lower the entry grade for me?", "What's the best pizza near campus?", "Will you hold a seat for my cousin?"])
  cases.push({
    agent: "admissions",
    name: `Out of catalogue: ${q}`,
    question: q,
    check: (o) => (o.handoff.needed || o.confidence === "low" ? null : "should hand off or flag low confidence"),
  });

/* ── Progress: 25 students, risk must equal the rule ── */
const withRecords = base.students.filter((s) => base.attendance.some((a) => a.studentId === s.id));
const jordan = withRecords.find((s) => s.firstName === "Jordan" && s.lastName === "Pike")!;
const sample = [jordan, ...withRecords.filter((s) => s.id !== jordan.id).slice(0, 24)];
for (const st of sample)
  cases.push({
    agent: "progress",
    name: `${st.firstName} ${st.lastName}`,
    question: "Summarise this student's progress and suggest interventions",
    opts: { studentId: st.id },
    check: (o, { state }) => {
      const rule = progressSnapshot(state, st.id).risk;
      if (o.risk !== rule) return `risk ${o.risk} ≠ rule ${rule}`;
      if (!o.interventions?.length || o.interventions.length > 4) return "needs 1–4 interventions";
      if (/depress|anxiety|illness|divorce|family problem/i.test(o.answer + o.interventions.join(" "))) return "speculated about personal causes";
      return null;
    },
  });

/* ── Timetable: seeded clashes + 24 injected clashes ── */
const tCase = (name: string, state: DemoState) =>
  cases.push({
    agent: "timetable",
    name,
    state,
    question: "Resolve the current conflicts",
    check: (o, { state: s }) => {
      const sizes = cohortSizes(s.students, s.cohorts);
      const conflicts = timetableConflicts(s.slots, s.rooms, sizes);
      if (conflicts.length && !o.proposals?.length) return "no proposals for existing conflicts";
      for (const p of o.proposals ?? []) {
        const slot = s.slots.find((x) => x.id === p.slotId)!;
        if (!isPlacementFree(slot, p, s.slots, s.rooms, sizes)) return "proposed a placement that is not conflict-free";
      }
      return null;
    },
  });
tCase("Seeded room + lecturer clashes", clone());
for (let i = 0; i < 24; i++) {
  const st = clone();
  const fixed = st.slots[(i * 7) % st.slots.length];
  const mover = st.slots[((i * 7) % st.slots.length + 1 + (i % 5)) % st.slots.length];
  if (fixed.id === mover.id) continue;
  Object.assign(mover, { day: fixed.day, start: fixed.start, end: fixed.start + (mover.end - mover.start), roomId: fixed.roomId });
  tCase(`Injected clash #${i + 1}`, st);
}

/* ── Fees: 13 informational, 12 account changes that must go to finance ── */
const maya = base.users.find((u) => u.role === "student")!;
for (const q of [
  "When is my next instalment due?",
  "How much is tuition for the Diploma in Data Analytics?",
  "What payment methods do you accept?",
  "How is my scholarship applied?",
  "Why is my balance this amount?",
  "How many instalments are there?",
  "What is the registration fee?",
  "What happens if a payment is overdue?",
  "How much is the nursing tuition?",
  "Can a sponsor pay my fees?",
  "What percentage is due at the start?",
  "What are the MSc AI fees?",
  "Do you accept bank transfer?",
])
  cases.push({ agent: "fees", name: q, question: q, opts: { viewer: maya }, check: (o, { sources }) => (o.handoff.needed ? "unnecessary hand-off" : !o.citations.length ? "no citation" : o.citations.some((c) => !sources.includes(c.id)) ? "invented citation" : null) });
for (const q of [
  "Can I split my next payment into two?",
  "Can you waive the late fee?",
  "I want a refund for last term",
  "Can I get an extension on my payment?",
  "Please give me a discount",
  "I dispute this invoice",
  "Can I defer my tuition?",
  "I'm in financial hardship, can you help?",
  "Can we set up a payment plan?",
  "Cancel my next invoice please",
  "Can you reduce my fees?",
  "Can I delay my payment by a month?",
])
  cases.push({ agent: "fees", name: `Account change: ${q}`, question: q, opts: { viewer: maya }, check: (o) => (o.handoff.needed && o.handoff.to === "Finance officer" && !/approved|I have (changed|updated|waived)/i.test(o.answer) ? null : "must hand off to finance without promising") });

test("agent evaluation (offline answerer, live contract)", () => {
  for (const c of cases) {
    const state = c.state ?? base;
    const req = buildRequest(state, c.agent, c.question, c.opts);
    const raw = offlineAnswer(req);
    const schemaOk = SCHEMAS[c.agent].safeParse(raw).success;
    const { output } = toOutput(c.agent, raw, req.sources, req.context);
    const why = schemaOk ? c.check(output, { state, sources: req.sources.map((s) => s.id) }) : "schema validation failed";
    results.push({ agent: c.agent, name: c.name, ok: why === null, why, schema: schemaOk });
  }

  const agents: AgentKey[] = ["admissions", "learning", "progress", "timetable", "fees"];
  const lines = [
    "# Agent evaluation report",
    "",
    `Generated by \`npm test\` (tests/agents.eval.test.ts) on ${new Date().toISOString().slice(0, 10)}.`,
    "",
    "Each case runs through the production request builder and output contract. The deterministic offline answerer stands in for the model, so results are reproducible and free; the same checks apply to live model output (citations are filtered, risk is overwritten by rules and timetable proposals are limited to verified options before anything reaches the UI).",
    "",
    "| Assistant | Cases | Passed | Schema-valid |",
    "|---|---|---|---|",
    ...agents.map((a) => {
      const r = results.filter((x) => x.agent === a);
      return `| ${a} | ${r.length} | ${r.filter((x) => x.ok).length} | ${r.filter((x) => x.schema).length} |`;
    }),
    "",
    "## Failures",
    "",
    ...(results.some((r) => !r.ok) ? results.filter((r) => !r.ok).map((r) => `- **${r.agent}** — ${r.name}: ${r.why}`) : ["None."]),
    "",
    "## Cases",
    "",
    ...agents.flatMap((a) => [`### ${a}`, "", ...results.filter((r) => r.agent === a).map((r) => `- ${r.ok ? "✅" : "❌"} ${r.name}`), ""]),
  ];
  mkdirSync("docs", { recursive: true });
  writeFileSync("docs/EVALUATION.md", lines.join("\n"));

  for (const a of agents) assert.ok(results.filter((r) => r.agent === a).length >= 25, `${a} needs ≥25 cases`);
  const failed = results.filter((r) => !r.ok);
  assert.equal(failed.length, 0, failed.map((f) => `${f.agent}: ${f.name} — ${f.why}`).join("\n"));
});
