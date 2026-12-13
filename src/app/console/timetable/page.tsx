"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarPlus, CheckCircle2, MapPin, MoveRight, Sparkles, User as UserIcon, Users, Wand2 } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { alternativesFor, cohortSizes, timetableConflicts } from "@/lib/rules";
import { DAYS, DAYS_SHORT, hhmm } from "@/lib/util";
import type { AgentOutput, TimetableSlot } from "@/lib/types";
import { Guard } from "@/components/console-shell";
import { Assistant } from "@/components/assistant";
import { Badge, Button, Card, cx, done, Drawer, EmptyState, Modal, PageHeader, Select, Tabs } from "@/components/ui";

const START = 8 * 60;
const END = 18 * 60;
const PX = 1.05; // px per minute

type Mode = "cohort" | "room" | "lecturer" | "all";

export default function TimetablePage() {
  return (
    <Guard perm="timetable.view" what="the timetable">
      <Timetable />
    </Guard>
  );
}

function Timetable() {
  const me = useMe()!;
  const s = useStore();
  const manage = can(me, "timetable.manage");
  const sizes = useMemo(() => cohortSizes(s.students, s.cohorts), [s.students, s.cohorts]);
  const conflicts = useMemo(() => timetableConflicts(s.slots, s.rooms, sizes), [s.slots, s.rooms, sizes]);
  const conflictIds = new Set(conflicts.flatMap((c) => c.slotIds));

  const [mode, setMode] = useState<Mode>(me.role === "lecturer" ? "lecturer" : "all");
  const [target, setTarget] = useState<string>(me.role === "lecturer" ? me.id : "");
  const [selected, setSelected] = useState<string | null>(null);
  const [genOpen, setGenOpen] = useState(false);

  const lecturers = s.users.filter((u) => s.slots.some((x) => x.lecturerId === u.id));
  const options = mode === "cohort" ? s.cohorts.map((c) => ({ id: c.id, label: c.name })) : mode === "room" ? s.rooms.map((r) => ({ id: r.id, label: `${r.name} · ${r.capacity} seats` })) : mode === "lecturer" ? lecturers.map((u) => ({ id: u.id, label: u.name })) : [];
  const effectiveTarget = mode === "all" ? "" : target && options.some((o) => o.id === target) ? target : options[0]?.id ?? "";
  const visible = s.slots.filter((x) => (mode === "cohort" ? x.cohortId === effectiveTarget : mode === "room" ? x.roomId === effectiveTarget : mode === "lecturer" ? x.lecturerId === effectiveTarget : true));

  const slot = selected ? s.slots.find((x) => x.id === selected) : null;
  const emptyCohorts = s.cohorts.filter((c) => !s.slots.some((x) => x.cohortId === c.id) && sizes.get(c.id));

  const applyProposal = (p: NonNullable<AgentOutput["proposals"]>[number]) => done(attempt(() => s.moveSlot(p.slotId, { day: p.day, start: p.start, roomId: p.roomId }, "Timetable Assistant proposal")), "Change applied — conflict re-checked by the scheduler");

  return (
    <>
      <PageHeader
        eyebrow="Academics"
        title="Timetable"
        description="Weekly teaching schedule across cohorts, rooms and lecturers. Conflicts are detected in code; the Timetable Assistant only proposes placements the scheduler has verified."
        actions={
          manage && (
            <Button variant="secondary" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setGenOpen(true)}>
              Generate cohort timetable
              {emptyCohorts.length > 0 && <Badge tone="coral">{emptyCohorts.length}</Badge>}
            </Button>
          )
        }
      />

      {conflicts.length > 0 ? (
        <div className="mb-5 grid gap-3 md:grid-cols-2">
          {conflicts.map((c) => (
            <div key={c.id} className="flex items-start gap-3 rounded-2xl border border-rose/25 bg-rose-soft/50 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink">{c.kind}</p>
                <p className="text-[0.8rem] text-ink-2">{c.detail}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.slotIds.map((id) => {
                    const x = s.slots.find((y) => y.id === id)!;
                    const course = s.courses.find((y) => y.id === x.courseId)!;
                    return (
                      <button key={id} onClick={() => setSelected(id)} className="rounded-lg border border-rose/20 bg-white px-2 py-1 text-[0.74rem] font-semibold text-ink hover:border-rose">
                        {course.code} {x.kind} · {DAYS_SHORT[x.day]} {hhmm(x.start)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mb-5 flex items-center gap-2.5 rounded-2xl border border-mint/25 bg-mint-soft/50 px-4 py-3 text-sm font-semibold text-mint">
          <CheckCircle2 className="h-5 w-5" /> No conflicts — every room, lecturer and cohort is free when scheduled.
        </div>
      )}

      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line-2 p-4 md:flex-row md:items-center">
            <Tabs
              value={mode}
              onChange={(m) => {
                setMode(m);
                setTarget("");
              }}
              items={[
                { value: "all", label: "All" },
                { value: "cohort", label: <><Users className="h-3.5 w-3.5" /> Cohort</> },
                { value: "room", label: <><MapPin className="h-3.5 w-3.5" /> Room</> },
                { value: "lecturer", label: <><UserIcon className="h-3.5 w-3.5" /> Lecturer</> },
              ]}
            />
            {mode !== "all" && (
              <Select value={effectiveTarget} onChange={(e) => setTarget(e.target.value)} className="md:w-72" aria-label={`Choose ${mode}`}>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
            <p className="text-[0.78rem] text-ink-3 md:ml-auto">
              {visible.length} weekly sessions{mode === "cohort" && effectiveTarget ? ` · ${sizes.get(effectiveTarget) ?? 0} students` : ""}
            </p>
          </div>
          {visible.length === 0 ? (
            <EmptyState title="Nothing scheduled" body={mode === "cohort" && manage ? "Generate a conflict-free timetable for this cohort." : "No sessions for this selection."} />
          ) : (
            <WeekGrid slots={visible} conflictIds={conflictIds} onSelect={setSelected} />
          )}
        </Card>

        <Card className="flex h-[44rem] flex-col overflow-hidden 2xl:sticky 2xl:top-20">
          <Assistant
            agent="timetable"
            title="Timetable Assistant"
            subtitle={conflicts.length ? `${conflicts.length} conflicts to resolve` : "No open conflicts"}
            className="h-full"
            renderExtra={(o) =>
              o.proposals && o.proposals.length > 0 ? (
                <div className="mt-3 space-y-2">
                  <p className="text-[0.72rem] font-bold tracking-wide text-ink-3 uppercase">Verified proposals</p>
                  {o.proposals.map((p) => {
                    const x = s.slots.find((y) => y.id === p.slotId);
                    if (!x) return null;
                    const course = s.courses.find((y) => y.id === x.courseId)!;
                    const applied = x.day === p.day && x.start === p.start && x.roomId === p.roomId;
                    return (
                      <div key={p.slotId} className="rounded-xl border border-line bg-paper p-3">
                        <p className="text-[0.82rem] font-bold text-ink">
                          {course.code} {x.kind}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[0.76rem] text-ink-2">
                          {DAYS_SHORT[x.day]} {hhmm(x.start)} · {s.rooms.find((r) => r.id === x.roomId)?.name}
                          <MoveRight className="h-3 w-3" />
                          <b>
                            {DAYS_SHORT[p.day]} {hhmm(p.start)} · {s.rooms.find((r) => r.id === p.roomId)?.name}
                          </b>
                        </p>
                        <p className="mt-1 text-[0.74rem] text-ink-3">{p.rationale}</p>
                        {manage ? (
                          <Button size="sm" className="mt-2" variant={applied ? "secondary" : "primary"} disabled={applied} onClick={() => applyProposal(p)}>
                            {applied ? "Applied" : "Apply change"}
                          </Button>
                        ) : (
                          <p className="mt-2 text-[0.72rem] text-ink-3">Only a coordinator can apply changes.</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : null
            }
          />
        </Card>
      </div>

      <Drawer open={slot != null} onClose={() => setSelected(null)} title={slot ? `${s.courses.find((c) => c.id === slot.courseId)?.code} ${slot.kind}` : ""}>
        {slot && <SlotDetail slot={slot} manage={manage} conflict={conflictIds.has(slot.id)} onDone={() => setSelected(null)} />}
      </Drawer>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Generate a cohort timetable" description="Places each course's lecture and tutorial in the first conflict-free room and time. Deterministic — no AI involved.">
        {s.cohorts.filter((c) => !s.slots.some((x) => x.cohortId === c.id)).length === 0 ? (
          <p className="text-sm text-ink-2">Every cohort already has a timetable.</p>
        ) : (
          <ul className="space-y-2">
            {s.cohorts
              .filter((c) => !s.slots.some((x) => x.cohortId === c.id))
              .map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">{c.name}</p>
                    <p className="text-[0.75rem] text-ink-3">
                      {sizes.get(c.id) ?? 0} students · {s.courses.filter((x) => x.programId === c.programId).length} courses
                    </p>
                  </div>
                  <Button
                    size="sm"
                    icon={<Wand2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      const r = attempt(() => s.generateTimetable(c.id));
                      if (done(r, `${r.ok ? r.value : 0} conflict-free sessions created`)) {
                        setGenOpen(false);
                        setMode("cohort");
                        setTarget(c.id);
                      }
                    }}
                  >
                    Generate
                  </Button>
                </li>
              ))}
          </ul>
        )}
      </Modal>
    </>
  );
}

function WeekGrid({ slots, conflictIds, onSelect }: { slots: TimetableSlot[]; conflictIds: Set<string>; onSelect: (id: string) => void }) {
  const s = useStore();
  const hours = Array.from({ length: (END - START) / 60 + 1 }, (_, i) => START + i * 60);
  const today = (new Date().getDay() + 6) % 7;
  return (
    <div className="scroll-thin overflow-x-auto">
      <div className="grid min-w-[820px] grid-cols-[3.5rem_repeat(5,1fr)]">
        <div />
        {DAYS.map((d, i) => (
          <div key={d} className={cx("border-b border-l border-line-2 px-3 py-2.5 text-[0.8rem] font-bold", i === today ? "text-brand" : "text-ink")}>
            {d}
            {i === today && <span className="ml-1.5 rounded-full bg-brand px-1.5 py-0.5 text-[0.62rem] text-white">Today</span>}
          </div>
        ))}
        <div className="relative" style={{ height: (END - START) * PX }}>
          {hours.map((h) => (
            <span key={h} className="absolute right-2 -translate-y-1/2 text-[0.68rem] text-ink-3 tabular-nums" style={{ top: (h - START) * PX }}>
              {hhmm(h)}
            </span>
          ))}
        </div>
        {DAYS.map((d, day) => {
          const items = slots.filter((x) => x.day === day).sort((a, b) => a.start - b.start);
          // simple lane assignment for overlapping sessions
          const lanes: number[] = [];
          const placed = items.map((x) => {
            let lane = lanes.findIndex((endAt) => endAt <= x.start);
            if (lane === -1) {
              lane = lanes.length;
              lanes.push(x.end);
            } else lanes[lane] = x.end;
            return { x, lane };
          });
          const laneCount = Math.max(1, lanes.length);
          return (
            <div key={d} className={cx("relative border-l border-line-2", day === today && "bg-brand-tint/40")} style={{ height: (END - START) * PX }}>
              {hours.map((h) => (
                <div key={h} className="absolute inset-x-0 border-t border-dashed border-line-2" style={{ top: (h - START) * PX }} />
              ))}
              {placed.map(({ x, lane }) => {
                const course = s.courses.find((c) => c.id === x.courseId)!;
                const program = s.programs.find((p) => p.id === course.programId)!;
                const bad = conflictIds.has(x.id);
                return (
                  <button
                    key={x.id}
                    onClick={() => onSelect(x.id)}
                    className={cx("absolute overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 text-left text-[0.68rem] leading-tight shadow-card transition hover:z-10 hover:shadow-pop", bad ? "animate-pulse border-rose bg-rose-soft ring-2 ring-rose/40" : "bg-white")}
                    style={{ top: (x.start - START) * PX + 1, height: (x.end - x.start) * PX - 2, left: `calc(${(lane / laneCount) * 100}% + 3px)`, width: `calc(${100 / laneCount}% - 6px)`, borderLeftColor: bad ? undefined : program.accent }}
                  >
                    <span className="block font-bold text-ink">{course.code}</span>
                    <span className="block truncate text-ink-3">
                      {x.kind} · {s.rooms.find((r) => r.id === x.roomId)?.name}
                    </span>
                    <span className="block truncate text-ink-3">
                      {hhmm(x.start)}–{hhmm(x.end)}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SlotDetail({ slot, manage, conflict, onDone }: { slot: TimetableSlot; manage: boolean; conflict: boolean; onDone: () => void }) {
  const s = useStore();
  const course = s.courses.find((c) => c.id === slot.courseId)!;
  const sizes = cohortSizes(s.students, s.cohorts);
  const alts = useMemo(() => alternativesFor(slot, s.slots, s.rooms, sizes, 6), [slot, s.slots, s.rooms, sizes]);
  return (
    <div className="space-y-5 text-sm">
      <div>
        <p className="font-semibold text-ink">{course.title}</p>
        <dl className="mt-3 space-y-1.5">
          {[
            ["When", `${DAYS[slot.day]} ${hhmm(slot.start)}–${hhmm(slot.end)}`],
            ["Room", s.rooms.find((r) => r.id === slot.roomId)?.name],
            ["Lecturer", s.users.find((u) => u.id === slot.lecturerId)?.name],
            ["Cohort", `${s.cohorts.find((c) => c.id === slot.cohortId)?.name} (${sizes.get(slot.cohortId) ?? 0})`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className="text-ink-3">{k}</dt>
              <dd className="text-right font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        {conflict && <Badge tone="rose" className="mt-3">Part of a conflict</Badge>}
      </div>
      {manage ? (
        <div>
          <h3 className="flex items-center gap-1.5 font-bold text-ink">
            <Sparkles className="h-4 w-4 text-brand" /> Conflict-free alternatives
          </h3>
          <p className="mt-0.5 text-[0.78rem] text-ink-3">Computed by the scheduler — closest to the current time first.</p>
          <ul className="mt-3 space-y-2">
            {alts.map((a) => (
              <li key={`${a.day}-${a.start}-${a.roomId}`} className="flex items-center justify-between gap-2 rounded-xl border border-line p-2.5">
                <span>
                  <b>
                    {DAYS_SHORT[a.day]} {hhmm(a.start)}
                  </b>{" "}
                  · {s.rooms.find((r) => r.id === a.roomId)?.name}
                </span>
                <Button size="sm" variant="secondary" onClick={() => done(attempt(() => s.moveSlot(slot.id, a, "manual")), "Session moved") && onDone()}>
                  Move here
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="rounded-xl bg-paper p-3 text-[0.8rem] text-ink-3">Read-only. Coordinators can move sessions.</p>
      )}
    </div>
  );
}

