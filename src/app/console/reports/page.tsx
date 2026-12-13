"use client";

import { useMemo } from "react";
import { Download, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { atRisk, attendanceByWeek, feeSummary, funnel, kpis } from "@/lib/metrics";
import { download, money, toCsv } from "@/lib/util";
import { Guard } from "@/components/console-shell";
import { Button, Card, CardHeader, cx, PageHeader } from "@/components/ui";
import { Bars, Donut, Funnel, Trend } from "@/components/charts";

export default function ReportsPage() {
  return (
    <Guard perm="reports.view" what="reports">
      <Reports />
    </Guard>
  );
}

function Reports() {
  const s = useStore();
  const k = useMemo(() => kpis(s), [s]);
  const f = useMemo(() => funnel(s), [s]);
  const weeks = useMemo(() => attendanceByWeek(s), [s]);
  const fees = useMemo(() => feeSummary(s), [s]);
  const risk = useMemo(() => atRisk(s), [s]);

  const cards = [
    { label: "Application completion", value: `${k.applicationCompletion}%`, target: "Target ≥ 80%", ok: k.applicationCompletion >= 80, help: "Started applications that were submitted" },
    { label: "Time to admission decision", value: `${k.timeToDecision} days`, target: "Target ≤ 14 days", ok: k.timeToDecision <= 14, help: "Submission → offer or decline" },
    { label: "Attendance rate", value: `${k.attendance}%`, target: "Target ≥ 85%", ok: k.attendance >= 85, help: "Last 28 days, excused counts as attended" },
    { label: "Assignment submission", value: `${k.submissionRate}%`, target: "Target ≥ 90%", ok: k.submissionRate >= 90, help: "Submitted by the due date or late" },
    { label: "Fee collection", value: `${k.feeCollection}%`, target: "Target ≥ 90%", ok: k.feeCollection >= 90, help: "Collected ÷ billed for invoices already due" },
    { label: "Learning assistant citation quality", value: k.citationQuality === null ? "—" : `${k.citationQuality}%`, target: "Target ≥ 95%", ok: k.citationQuality === null || k.citationQuality >= 95, help: k.citationQuality === null ? "Run the assistants to populate" : "Grounded answers cite a source or hand off" },
  ];

  const byProgram = s.programs.map((p) => ({ label: p.code, value: s.applications.filter((a) => a.programId === p.id && a.status !== "Draft").length, color: p.accent }));
  const aiByAgent = (["admissions", "learning", "progress", "timetable", "fees"] as const).map((a) => ({ label: a[0].toUpperCase() + a.slice(1), value: s.aiRuns.filter((r) => r.agent === a).length }));

  const exportCsv = () => {
    download(
      "edupilot-kpi-report.csv",
      toCsv([
        ...cards.map((c) => ({ section: "KPI", metric: c.label, value: c.value, note: c.target })),
        ...f.map((x) => ({ section: "Admissions funnel", metric: x.label, value: x.value, note: "" })),
        ...weeks.map((w) => ({ section: "Attendance by week", metric: w.label, value: `${w.rate}%`, note: "" })),
        { section: "Fees", metric: "Billed", value: fees.billed, note: "" },
        { section: "Fees", metric: "Collected", value: fees.collected, note: "" },
        { section: "Fees", metric: "Outstanding", value: fees.outstanding, note: "" },
        { section: "Progress", metric: "Students flagged", value: risk.length, note: `${risk.filter((r) => r.snap.risk === "high").length} high risk` },
        { section: "AI", metric: "Runs", value: k.aiRuns, note: k.helpfulRate === null ? "" : `${k.helpfulRate}% rated helpful` },
      ]),
    );
    s.log("report.export", "report", "KPI report exported to CSV");
  };

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Institution report"
        description={`Leadership view of ${s.settings.institution}. Every figure is calculated from the records in this sandbox — synthetic data, not real performance.`}
        actions={
          <>
            <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print
            </Button>
            <Button icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
              Export CSV
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.label} className="p-5">
            <p className="text-[0.78rem] font-semibold text-ink-3">{c.label}</p>
            <p className="font-display mt-1 text-3xl font-semibold text-ink tabular-nums">{c.value}</p>
            <div className="mt-2 flex items-center justify-between text-[0.75rem]">
              <span className="text-ink-3">{c.help}</span>
              <span className={cx("shrink-0 rounded-full px-2 py-0.5 font-semibold", c.ok ? "bg-mint-soft text-mint" : "bg-amber-soft text-amber")}>{c.target}</span>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Admissions funnel" />
          <div className="p-5 pt-0">
            <Funnel stages={f} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Applications by programme" />
          <div className="p-5 pt-0">
            <Bars data={byProgram} height={170} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Weekly attendance" />
          <div className="p-5 pt-0">
            <Trend points={weeks.map((w) => w.rate)} labels={weeks.map((w) => w.label)} min={60} max={100} format={(v) => `${v}%`} color="var(--color-mint)" />
          </div>
        </Card>
        <Card>
          <CardHeader title="Fees" subtitle={`${money(fees.collected)} of ${money(fees.billed)} collected`} />
          <div className="flex items-center gap-6 p-5 pt-0">
            <Donut
              segments={[
                { label: "Paid", value: fees.paid, color: "var(--color-mint)" },
                { label: "Partially paid", value: fees.partially, color: "var(--color-amber)" },
                { label: "Due", value: fees.due, color: "var(--color-sky)" },
                { label: "Overdue", value: fees.overdue, color: "var(--color-rose)" },
              ]}
              center={<span className="text-lg font-bold">{fees.rate}%</span>}
            />
            <ul className="space-y-1.5 text-sm">
              {[
                ["Paid", fees.paid, "bg-mint"],
                ["Partially paid", fees.partially, "bg-amber"],
                ["Due", fees.due, "bg-sky"],
                ["Overdue", fees.overdue, "bg-rose"],
              ].map(([l, v, c]) => (
                <li key={l as string} className="flex items-center gap-2">
                  <span className={cx("h-2.5 w-2.5 rounded-full", c as string)} /> {l} <b className="ml-auto pl-4 tabular-nums">{v}</b>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <Card>
          <CardHeader title="Students flagged for intervention" subtitle="Rule-based risk level" />
          <div className="grid grid-cols-2 gap-3 p-5 pt-0">
            <div className="rounded-2xl bg-rose-soft/60 p-4">
              <p className="font-display text-3xl font-semibold text-rose">{risk.filter((r) => r.snap.risk === "high").length}</p>
              <p className="text-[0.8rem] text-ink-2">High risk</p>
            </div>
            <div className="rounded-2xl bg-amber-soft/60 p-4">
              <p className="font-display text-3xl font-semibold text-amber">{risk.filter((r) => r.snap.risk === "moderate").length}</p>
              <p className="text-[0.8rem] text-ink-2">Moderate risk</p>
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="AI assistant usage" subtitle={k.helpfulRate === null ? "No feedback yet" : `${k.helpfulRate}% of rated answers marked helpful`} />
          <div className="p-5 pt-0">
            <Bars data={aiByAgent} height={150} color="var(--color-violet)" />
          </div>
        </Card>
      </div>
    </>
  );
}
