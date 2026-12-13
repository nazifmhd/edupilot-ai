"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Clock3, Download, KanbanSquare, List } from "lucide-react";
import { useStore } from "@/lib/store";
import { applicationChecklist, completeness, seatsTaken } from "@/lib/rules";
import type { Application, ApplicationStatus } from "@/lib/types";
import { daysBetween, download, fmtDate, toCsv } from "@/lib/util";
import { kpis } from "@/lib/metrics";
import { Guard } from "@/components/console-shell";
import { Avatar, Badge, Button, Card, cx, EmptyState, PageHeader, Progress, SearchInput, Select, Stat, StatusBadge, Table, Tabs, Td, Th } from "@/components/ui";

const COLUMNS: ApplicationStatus[] = ["Submitted", "Under review", "Docs requested", "Offer made", "Accepted", "Enrolled"];

export default function AdmissionsPage() {
  return (
    <Guard perm="admissions.view" what="admissions">
      <Admissions />
    </Guard>
  );
}

function Admissions() {
  const s = useStore();
  const [view, setView] = useState<"board" | "table">("board");
  const [q, setQ] = useState("");
  const [program, setProgram] = useState("all");
  const [closed, setClosed] = useState(false);

  const rows = useMemo(() => {
    return s.applications
      .filter((a) => (program === "all" ? true : a.programId === program))
      .filter((a) => `${a.applicant.firstName} ${a.applicant.lastName} ${a.ref} ${a.applicant.email}`.toLowerCase().includes(q.toLowerCase()))
      .map((a) => {
        const p = s.programs.find((x) => x.id === a.programId)!;
        const pct = completeness(applicationChecklist(a, s.documents.filter((d) => d.applicationId === a.id), p));
        return { a, p, pct };
      });
  }, [s.applications, s.documents, s.programs, program, q]);

  const k = kpis(s);
  const exportCsv = () => {
    download(
      "applications.csv",
      toCsv(rows.map(({ a, p, pct }) => ({ ref: a.ref, name: `${a.applicant.firstName} ${a.applicant.lastName}`, programme: p.code, status: a.status, completeness: pct, submitted: a.submittedAt?.slice(0, 10) ?? "", source: a.source, previous_average: a.applicant.previousAverage }))),
    );
  };

  return (
    <>
      <PageHeader
        eyebrow="Admissions"
        title="Applications pipeline"
        description="Review applications, verify documents and move applicants from submission to enrolment. Offers are blocked by rules until every required item is complete."
        actions={
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
            Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open applications" value={s.applications.filter((a) => ["Submitted", "Under review", "Docs requested"].includes(a.status)).length} />
        <Stat label="Completion rate" value={`${k.applicationCompletion}%`} tone="mint" hint="started → submitted" />
        <Stat label="Avg time to decision" value={`${k.timeToDecision} d`} tone="violet" icon={<Clock3 className="h-4 w-4" />} />
        <Stat label="Offers outstanding" value={s.applications.filter((a) => a.status === "Offer made").length} tone="amber" hint={`${s.applications.filter((a) => a.status === "Accepted").length} accepted, awaiting enrolment`} />
      </div>

      <Card className="mt-5">
        <div className="flex flex-col gap-3 border-b border-line-2 p-4 lg:flex-row lg:items-center">
          <SearchInput value={q} onChange={setQ} placeholder="Search name, ref or email" />
          <Select value={program} onChange={(e) => setProgram(e.target.value)} className="lg:w-64" aria-label="Filter by programme">
            <option value="all">All programmes</option>
            {s.programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" /> Show drafts &amp; closed
          </label>
          <div className="lg:ml-auto">
            <Tabs
              value={view}
              onChange={setView}
              items={[
                { value: "board", label: <><KanbanSquare className="h-3.5 w-3.5" /> Board</> },
                { value: "table", label: <><List className="h-3.5 w-3.5" /> Table</> },
              ]}
            />
          </div>
        </div>

        {view === "board" ? (
          <div className="scroll-thin overflow-x-auto p-4">
            <div className="grid min-w-[1100px] grid-cols-6 gap-3">
              {COLUMNS.map((col) => {
                const items = rows.filter((r) => r.a.status === col);
                return (
                  <div key={col} className="flex min-h-64 flex-col rounded-2xl bg-paper/70 p-2.5">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <StatusBadge status={col} />
                      <span className="text-[0.75rem] font-bold text-ink-3 tabular-nums">{items.length}</span>
                    </div>
                    <div className="space-y-2">
                      {items.length === 0 && <p className="px-1 py-6 text-center text-[0.75rem] text-ink-3">Empty</p>}
                      {items.map(({ a, p, pct }) => (
                        <AppCard key={a.id} a={a} code={p.code} accent={p.accent} pct={pct} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            {closed && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {(["Draft", "Rejected", "Withdrawn"] as const).map((st) => (
                  <div key={st} className="rounded-2xl bg-paper/70 p-2.5">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <StatusBadge status={st} />
                      <span className="text-[0.75rem] font-bold text-ink-3">{rows.filter((r) => r.a.status === st).length}</span>
                    </div>
                    <div className="space-y-2">
                      {rows
                        .filter((r) => r.a.status === st)
                        .map(({ a, p, pct }) => (
                          <AppCard key={a.id} a={a} code={p.code} accent={p.accent} pct={pct} />
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No applications match" body="Try another search or programme." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Applicant</Th>
                <Th>Programme</Th>
                <Th>Status</Th>
                <Th>Completeness</Th>
                <Th>Previous avg.</Th>
                <Th>Submitted</Th>
                <Th>Source</Th>
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((r) => closed || !["Draft", "Rejected", "Withdrawn"].includes(r.a.status))
                .sort((x, y) => (y.a.submittedAt ?? "").localeCompare(x.a.submittedAt ?? ""))
                .map(({ a, p, pct }) => (
                  <tr key={a.id} className="transition hover:bg-paper/50">
                    <Td>
                      <Link href={`/console/admissions/${a.id}`} className="flex items-center gap-2.5 font-semibold text-ink hover:text-brand">
                        <Avatar name={`${a.applicant.firstName} ${a.applicant.lastName}`} hue={(a.ref.charCodeAt(5) * 37) % 360} size={30} />
                        <span>
                          {a.applicant.firstName} {a.applicant.lastName}
                          <span className="block text-[0.72rem] font-normal text-ink-3">{a.ref}</span>
                        </span>
                      </Link>
                    </Td>
                    <Td>{p.code}</Td>
                    <Td>
                      <StatusBadge status={a.status} />
                    </Td>
                    <Td>
                      <div className="flex w-32 items-center gap-2">
                        <Progress value={pct} tone={pct === 100 ? "mint" : pct >= 70 ? "brand" : "amber"} />
                        <span className="text-[0.75rem] tabular-nums">{pct}%</span>
                      </div>
                    </Td>
                    <Td className={cx(a.applicant.previousAverage < p.minGrade && "font-semibold text-rose")}>{a.applicant.previousAverage}%</Td>
                    <Td>{fmtDate(a.submittedAt)}</Td>
                    <Td>{a.source}</Td>
                  </tr>
                ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card className="mt-5 p-5">
        <h2 className="text-sm font-bold text-ink">Seats by programme</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {s.programs.map((p) => {
            const taken = seatsTaken(s, p.id);
            return (
              <div key={p.id}>
                <div className="flex justify-between text-[0.8rem]">
                  <span className="font-semibold text-ink">{p.name}</span>
                  <span className="text-ink-3 tabular-nums">
                    {taken}/{p.seats}
                  </span>
                </div>
                <Progress className="mt-1.5" value={(taken / p.seats) * 100} tone={taken / p.seats > 0.9 ? "rose" : "brand"} />
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}

function AppCard({ a, code, accent, pct }: { a: Application; code: string; accent: string; pct: number }) {
  const days = a.submittedAt ? daysBetween(a.submittedAt.slice(0, 10), new Date().toISOString().slice(0, 10)) : null;
  return (
    <Link href={`/console/admissions/${a.id}`} className="block rounded-xl border border-line bg-white p-3 shadow-card transition hover:-translate-y-0.5 hover:border-brand/40">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[0.84rem] leading-snug font-bold text-ink">
          {a.applicant.firstName} {a.applicant.lastName}
        </p>
        {a.demo && <Badge tone="coral">New</Badge>}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-[0.72rem] text-ink-3">
        <span className="rounded-md px-1.5 py-0.5 font-bold text-white" style={{ background: accent }}>
          {code}
        </span>
        <span>{a.ref}</span>
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <Progress value={pct} tone={pct === 100 ? "mint" : pct >= 70 ? "brand" : "amber"} />
        <span className="text-[0.7rem] font-semibold text-ink-3 tabular-nums">{pct}%</span>
      </div>
      {days !== null && <p className="mt-1.5 text-[0.7rem] text-ink-3">{days === 0 ? "Today" : `${days} d ago`} · {a.source}</p>}
    </Link>
  );
}
