import { test } from "node:test";
import assert from "node:assert/strict";
import { createSeed } from "../src/lib/seed";
import { timetableConflicts, cohortSizes, applicationChecklist, courseGrade, invoiceStatus, progressSnapshot, canTransition, letterFor, buildInvoices, alternativesFor, isPlacementFree } from "../src/lib/rules";

const now = new Date("2026-12-09T10:00:00");
const s = createSeed(now);

test("seed is deterministic", () => {
  const b = createSeed(now);
  assert.equal(JSON.stringify(s), JSON.stringify(b));
});

test("seed volumes", () => {
  const counts = Object.fromEntries(Object.entries(s).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, (v as unknown[]).length]));
  console.log(counts, "bytes", JSON.stringify(s).length);
  assert.ok(s.students.length >= 70);
  assert.ok(s.applications.length >= 30);
});

test("exactly the two deliberate timetable conflicts", () => {
  const c = timetableConflicts(s.slots, s.rooms, cohortSizes(s.students, s.cohorts));
  console.log(c.map((x) => x.kind));
  assert.equal(c.filter((x) => x.kind === "Room double-booked").length, 1);
  assert.equal(c.filter((x) => x.kind === "Lecturer clash").length, 1);
  assert.equal(c.length, 2);
});

test("alternatives are conflict free", () => {
  const sizes = cohortSizes(s.students, s.cohorts);
  const c = timetableConflicts(s.slots, s.rooms, sizes)[0];
  const slot = s.slots.find((x) => x.id === c.slotIds[1])!;
  const alts = alternativesFor(slot, s.slots, s.rooms, sizes);
  assert.ok(alts.length > 0);
  assert.ok(isPlacementFree(slot, alts[0], s.slots, s.rooms, sizes));
  const moved = s.slots.map((x) => (x.id === slot.id ? { ...x, day: alts[0].day, start: alts[0].start, end: alts[0].start + (slot.end - slot.start), roomId: alts[0].roomId } : x));
  assert.equal(timetableConflicts(moved, s.rooms, sizes).filter((x) => x.slotIds.includes(slot.id)).length, 0);
});

test("incomplete application is flagged", () => {
  const app = s.applications.find((a) => a.applicant.firstName === "Kai" && a.applicant.lastName === "Rahman")!;
  const prog = s.programs.find((p) => p.id === app.programId)!;
  const list = applicationChecklist(app, s.documents.filter((d) => d.applicationId === app.id), prog);
  assert.equal(list.find((x) => x.item === "Transcript")!.ok, false);
});

test("rules", () => {
  assert.ok(canTransition("Under review", "Offer made"));
  assert.ok(!canTransition("Submitted", "Enrolled"));
  assert.equal(letterFor(86).letter, "A");
  assert.equal(letterFor(39).letter, "F");
  const jordan = s.students.find((x) => x.firstName === "Jordan" && x.lastName === "Pike")!;
  const snap = progressSnapshot(s, jordan.id);
  console.log("jordan", snap);
  assert.notEqual(snap.risk, "low");
  const maya = s.students.find((x) => x.firstName === "Maya")!;
  console.log("maya", progressSnapshot(s, maya.id));
  const plan = s.feePlans[0];
  const inv = buildInvoices(plan, "x", "2026-01-05", 10, 1);
  assert.equal(inv.length, 4);
  assert.equal(inv[1].discount, Math.round(inv[1].amount * 0.1));
  const statuses = s.invoices.map((i) => invoiceStatus(i, s.payments, "2026-12-09"));
  console.log(Object.fromEntries([...new Set(statuses)].map((k) => [k, statuses.filter((x) => x === k).length])));
  const c = s.courses[0];
  console.log("grade", courseGrade(c.id, maya.id, s.assessments, s.grades));
});
