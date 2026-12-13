"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useStore } from "@/lib/store";
import { progressSnapshot } from "@/lib/rules";
import { download, toCsv } from "@/lib/util";
import { Guard } from "@/components/console-shell";
import { Avatar, Button, Card, cx, EmptyState, PageHeader, SearchInput, Select, StatusBadge, Table, Td, Th } from "@/components/ui";

export default function StudentsPage() {
  return (
    <Guard perm="students.view" what="student records">
      <Students />
    </Guard>
  );
}

function Students() {
  const s = useStore();
  const [q, setQ] = useState("");
  const [program, setProgram] = useState("all");
  const [risk, setRisk] = useState("all");
  const [status, setStatus] = useState("Active");
  const [page, setPage] = useState(0);
  const PER = 20;

  const rows = useMemo(
    () =>
      s.students
        .filter((st) => (program === "all" ? true : st.programId === program))
        .filter((st) => (status === "all" ? true : st.status === status))
        .filter((st) => `${st.firstName} ${st.lastName} ${st.studentNo} ${st.email}`.toLowerCase().includes(q.toLowerCase()))
        .map((st) => ({ st, snap: progressSnapshot(s, st.id), program: s.programs.find((p) => p.id === st.programId)!, cohort: s.cohorts.find((c) => c.id === st.cohortId)! }))
        .filter((r) => (risk === "all" ? true : r.snap.risk === risk))
        .sort((a, b) => a.st.lastName.localeCompare(b.st.lastName)),
    [s, q, program, risk, status],
  );
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const view = rows.slice(page * PER, page * PER + PER);

  return (
    <>
      <PageHeader
        eyebrow="Student information system"
        title="Students"
        description="Profiles, guardians, enrolment, attendance, grades, fees and support — one record per student."
        actions={
          <Button
            variant="secondary"
            icon={<Download className="h-4 w-4" />}
            onClick={() => download("students.csv", toCsv(rows.map(({ st, program, cohort, snap }) => ({ student_no: st.studentNo, name: `${st.firstName} ${st.lastName}`, email: st.email, programme: program.code, cohort: cohort.name, status: st.status, attendance: snap.attendance, average: snap.average ?? "", risk: snap.risk }))))}
          >
            Export CSV
          </Button>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-line-2 p-4 lg:flex-row">
          <SearchInput
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(0);
            }}
            placeholder="Search name, student number or email"
          />
          <Select value={program} onChange={(e) => { setProgram(e.target.value); setPage(0); }} className="lg:w-60" aria-label="Programme">
            <option value="all">All programmes</option>
            {s.programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }} className="lg:w-40" aria-label="Status">
            <option value="all">Any status</option>
            {["Active", "On leave", "Withdrawn", "Graduated"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
          <Select value={risk} onChange={(e) => { setRisk(e.target.value); setPage(0); }} className="lg:w-44" aria-label="Risk">
            <option value="all">Any progress risk</option>
            <option value="high">High risk</option>
            <option value="moderate">Moderate risk</option>
            <option value="low">Low risk</option>
          </Select>
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No students match" body="Adjust the filters or search." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Student</Th>
                  <Th>Programme · cohort</Th>
                  <Th>Status</Th>
                  <Th>Attendance</Th>
                  <Th>Average</Th>
                  <Th>Progress risk</Th>
                </tr>
              </thead>
              <tbody>
                {view.map(({ st, snap, program, cohort }) => (
                  <tr key={st.id} className="hover:bg-paper/50">
                    <Td>
                      <Link href={`/console/students/${st.id}`} className="flex items-center gap-2.5 font-semibold text-ink hover:text-brand">
                        <Avatar name={`${st.firstName} ${st.lastName}`} hue={st.hue} size={32} />
                        <span>
                          {st.firstName} {st.lastName}
                          <span className="block text-[0.72rem] font-normal text-ink-3">{st.studentNo}</span>
                        </span>
                      </Link>
                    </Td>
                    <Td>
                      <span className="font-semibold text-ink">{program.code}</span>
                      <span className="block text-[0.74rem] text-ink-3">{cohort.name}</span>
                    </Td>
                    <Td>
                      <StatusBadge status={st.status} />
                    </Td>
                    <Td className={cx("tabular-nums", snap.attendance < 75 ? "font-semibold text-rose" : snap.attendance < 85 && "text-amber")}>{snap.attendance}%</Td>
                    <Td className="tabular-nums">{snap.average !== null ? `${snap.average}%` : "—"}</Td>
                    <Td>
                      <StatusBadge status={snap.risk} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="flex items-center justify-between border-t border-line-2 px-5 py-3 text-[0.8rem] text-ink-3">
              <span>
                {page * PER + 1}–{Math.min(rows.length, page * PER + PER)} of {rows.length}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
