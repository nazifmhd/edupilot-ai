"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Lock, ShieldCheck } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { fmtDateTime, relTime } from "@/lib/util";
import type { CaseStatus, SupportCase } from "@/lib/types";
import { Guard } from "@/components/console-shell";
import { Avatar, Badge, Button, Callout, Card, CardHeader, cx, done, Drawer, EmptyState, PageHeader, Select, Stat, StatusBadge, Tabs, Textarea } from "@/components/ui";

const STATUSES: CaseStatus[] = ["Open", "In progress", "Waiting on student", "Resolved"];

export default function SupportPage() {
  return (
    <Guard perm="support.view" what="student support">
      <Support />
    </Guard>
  );
}

function Support() {
  const me = useMe()!;
  const s = useStore();
  const seeConfidential = can(me, "support.confidential");
  const manage = can(me, "support.manage");
  const [filter, setFilter] = useState<"active" | "mine" | "resolved">("active");
  const [openId, setOpenId] = useState<string | null>(null);
  const log = s.log;

  const restrictedCount = s.cases.filter((c) => c.confidential).length;
  useEffect(() => {
    if (!seeConfidential && restrictedCount) log("support.restricted_view", "support_case", `${me.name} viewed the case list; ${restrictedCount} confidential wellbeing case(s) were withheld`);
  }, [seeConfidential, restrictedCount, log, me.name]);

  const cases = useMemo(
    () =>
      s.cases
        .filter((c) => (filter === "resolved" ? c.status === "Resolved" : c.status !== "Resolved"))
        .filter((c) => (filter === "mine" ? c.assigneeId === me.id : true))
        .sort((a, b) => ["Urgent", "High", "Normal", "Low"].indexOf(a.priority) - ["Urgent", "High", "Normal", "Low"].indexOf(b.priority) || b.updatedAt.localeCompare(a.updatedAt)),
    [s.cases, filter, me.id],
  );
  const open = openId ? s.cases.find((c) => c.id === openId) : null;
  const upcoming = s.appointments.filter((a) => a.status === "Booked" && a.start >= new Date().toISOString()).sort((a, b) => a.start.localeCompare(b.start));

  return (
    <>
      <PageHeader eyebrow="Students" title="Student support" description="Academic, financial and wellbeing cases. Wellbeing records are confidential: only student support staff can open them, and every restricted view is audited." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open cases" value={s.cases.filter((c) => c.status === "Open").length} tone="coral" />
        <Stat label="In progress" value={s.cases.filter((c) => c.status === "In progress").length} />
        <Stat label="Urgent" value={s.cases.filter((c) => c.priority === "Urgent" && c.status !== "Resolved").length} tone="rose" />
        <Stat label="Appointments ahead" value={upcoming.length} tone="violet" icon={<CalendarClock className="h-4 w-4" />} />
      </div>

      {!seeConfidential && restrictedCount > 0 && (
        <Callout tone="violet" icon={<Lock className="h-4 w-4" />} title="Some records are restricted" className="mt-5">
          {restrictedCount} confidential wellbeing case{restrictedCount > 1 ? "s are" : " is"} hidden from your role. Switch to the student support persona to see how counsellors work with them.
        </Callout>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <div className="border-b border-line-2 p-4">
            <Tabs
              value={filter}
              onChange={setFilter}
              items={[
                { value: "active", label: "Active" },
                { value: "mine", label: "Assigned to me" },
                { value: "resolved", label: "Resolved" },
              ]}
            />
          </div>
          {cases.length === 0 ? (
            <EmptyState title="No cases here" body="Nothing in this view right now." />
          ) : (
            <ul className="divide-y divide-line-2">
              {cases.map((c) => {
                const st = s.students.find((x) => x.id === c.studentId);
                const locked = c.confidential && !seeConfidential;
                return (
                  <li key={c.id}>
                    <button className={cx("flex w-full items-center gap-3 px-5 py-3.5 text-left transition", locked ? "cursor-not-allowed" : "hover:bg-paper/60")} onClick={() => !locked && setOpenId(c.id)} disabled={locked}>
                      {locked ? (
                        <span className="grid h-9 w-9 place-items-center rounded-full bg-paper-2 text-ink-3">
                          <Lock className="h-4 w-4" />
                        </span>
                      ) : (
                        <Avatar name={st ? `${st.firstName} ${st.lastName}` : "Applicant"} hue={st?.hue ?? 200} size={36} />
                      )}
                      <div className="min-w-0 flex-1">
                        {locked ? (
                          <>
                            <p className="text-sm font-semibold text-ink-3">Restricted wellbeing case</p>
                            <p className="text-[0.75rem] text-ink-3">{c.ref} · visible to student support only</p>
                          </>
                        ) : (
                          <>
                            <p className="truncate text-sm font-semibold text-ink">
                              {c.confidential && <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-violet" />}
                              {c.subject}
                            </p>
                            <p className="truncate text-[0.75rem] text-ink-3">
                              {c.ref} · {st ? `${st.firstName} ${st.lastName}` : "—"} · {c.category} · {relTime(c.updatedAt)}
                            </p>
                          </>
                        )}
                      </div>
                      {!locked && <StatusBadge status={c.priority} />}
                      <StatusBadge status={c.status} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Upcoming appointments" icon={<CalendarClock className="h-4 w-4" />} />
          {upcoming.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-ink-3">No upcoming appointments.</p>
          ) : (
            <ul className="space-y-2 px-5 pb-5">
              {upcoming.map((a) => {
                const st = s.students.find((x) => x.id === a.studentId);
                const restricted = a.kind === "Wellbeing" && !seeConfidential;
                return (
                  <li key={a.id} className="rounded-xl bg-paper p-3 text-sm">
                    <p className="font-semibold text-ink">{restricted ? "Wellbeing appointment" : `${a.kind} · ${st?.firstName} ${st?.lastName}`}</p>
                    <p className="text-[0.75rem] text-ink-3">
                      {fmtDateTime(a.start)} · {s.users.find((u) => u.id === a.staffId)?.name}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Drawer open={open != null} onClose={() => setOpenId(null)} title={open ? `${open.ref} · ${open.category}` : ""} width="max-w-lg">
        {open && <CaseDetail c={open} manage={manage} />}
      </Drawer>
    </>
  );
}

function CaseDetail({ c, manage }: { c: SupportCase; manage: boolean }) {
  const s = useStore();
  const [note, setNote] = useState("");
  const st = s.students.find((x) => x.id === c.studentId);
  const staff = s.users.filter((u) => ["counsellor", "coordinator", "finance", "admissions"].includes(u.role));
  return (
    <div className="space-y-5 text-sm">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={c.priority} />
          {c.confidential && <Badge tone="violet">Confidential</Badge>}
        </div>
        <h3 className="mt-2 text-lg font-bold text-ink">{c.subject}</h3>
        <p className="text-[0.78rem] text-ink-3">
          {st ? `${st.firstName} ${st.lastName} · ${st.studentNo}` : "No student linked"} · opened {relTime(c.createdAt)}
        </p>
        <p className="mt-3 text-ink-2">{c.description}</p>
      </div>
      {manage && (
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[0.78rem] font-semibold text-ink-2">
            Status
            <Select className="mt-1" value={c.status} onChange={(e) => done(attempt(() => s.updateCase(c.id, { status: e.target.value as CaseStatus })), "Case updated")}>
              {STATUSES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </label>
          <label className="text-[0.78rem] font-semibold text-ink-2">
            Assignee
            <Select className="mt-1" value={c.assigneeId ?? ""} onChange={(e) => done(attempt(() => s.updateCase(c.id, { assigneeId: e.target.value })), "Case reassigned")}>
              {staff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </label>
        </div>
      )}
      <div>
        <h4 className="text-[0.74rem] font-bold tracking-wide text-ink-3 uppercase">Notes</h4>
        {c.notes.length === 0 ? (
          <p className="mt-2 text-ink-3">No notes yet.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {c.notes.map((n, i) => (
              <li key={i} className="rounded-xl bg-paper p-3">
                <p className="text-ink">{n.text}</p>
                <p className="mt-1 text-[0.72rem] text-ink-3">
                  {s.users.find((u) => u.id === n.by)?.name} · {fmtDateTime(n.at)}
                </p>
              </li>
            ))}
          </ul>
        )}
        {manage && (
          <div className="mt-3">
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a case note…" aria-label="Case note" />
            <Button
              className="mt-2"
              size="sm"
              disabled={note.trim().length < 3}
              onClick={() => {
                if (done(attempt(() => s.updateCase(c.id, {}, note)), "Note added")) setNote("");
              }}
            >
              Add note
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
