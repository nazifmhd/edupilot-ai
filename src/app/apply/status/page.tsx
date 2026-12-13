"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, CloudUpload, GraduationCap, PartyPopper, Sparkles } from "lucide-react";
import { attempt, useStore } from "@/lib/store";
import { applicationChecklist, completeness, PIPELINE } from "@/lib/rules";
import { fmtDate, fmtDateTime } from "@/lib/util";
import type { Application } from "@/lib/types";
import { Assistant } from "@/components/assistant";
import { Badge, Button, Callout, Card, cx, done, EmptyState, Modal, Progress, StatusBadge } from "@/components/ui";

export default function ApplicationStatus() {
  const s = useStore();
  const mine = s.applications.filter((a) => s.applicantAppIds.includes(a.id));
  const [askFor, setAskFor] = useState<Application | null>(null);

  if (mine.length === 0)
    return (
      <EmptyState
        icon={<GraduationCap className="h-6 w-6" />}
        title="No applications in this browser yet"
        body="Applications you start here are saved in this demo sandbox so you can follow them through review, offer and enrolment."
        action={
          <Link href="/apply">
            <Button>Browse programmes</Button>
          </Link>
        }
      />
    );

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-3xl font-semibold text-ink">My applications</h1>
      <p className="mt-1 text-sm text-ink-2">Track progress, upload requested documents and respond to offers.</p>
      <div className="mt-6 space-y-5">
        {mine.map((app) => (
          <AppStatusCard key={app.id} app={app} onAsk={() => setAskFor(app)} />
        ))}
      </div>

      <Modal open={askFor !== null} onClose={() => setAskFor(null)} title="Admissions Assistant" size="lg">
        {askFor && (
          <div className="-mx-6 -my-2 h-[30rem]">
            <Assistant agent="admissions" opts={{ applicationId: askFor.id }} minimal starters={["Is my application complete?", "What happens after I submit?", "When will I hear back?"]} className="h-full" />
          </div>
        )}
      </Modal>
    </div>
  );
}

function AppStatusCard({ app, onAsk }: { app: Application; onAsk: () => void }) {
  const s = useStore();
  const program = s.programs.find((p) => p.id === app.programId)!;
  const docs = s.documents.filter((d) => d.applicationId === app.id);
  const checklist = applicationChecklist(app, docs, program);
  const pct = completeness(checklist);
  const stage = PIPELINE.indexOf(app.status);
  const student = app.studentId ? s.students.find((x) => x.id === app.studentId) : null;
  const canUpload = ["Draft", "Submitted", "Under review", "Docs requested"].includes(app.status);
  const messages = s.notifications.filter((n) => n.to === app.applicant.email).slice(0, 4);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-2 p-5" style={{ background: `linear-gradient(90deg, ${program.accent}14, transparent)` }}>
        <div>
          <p className="text-[0.75rem] font-bold text-ink-3">{app.ref}</p>
          <h2 className="text-lg font-bold text-ink">{program.name}</h2>
          <p className="text-[0.8rem] text-ink-3">{app.submittedAt ? `Submitted ${fmtDate(app.submittedAt)}` : "Draft — not submitted yet"}</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={app.status} />
          <Button size="sm" variant="soft" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={onAsk}>
            Ask about this
          </Button>
        </div>
      </div>

      {stage >= 0 && (
        <ol className="grid grid-cols-6 gap-1.5 px-5 pt-5">
          {PIPELINE.map((st, i) => (
            <li key={st}>
              <div className={cx("h-1.5 rounded-full", i <= stage ? (st === "Docs requested" && i === stage ? "bg-amber" : "bg-brand") : "bg-line")} />
              <p className={cx("mt-1 hidden text-[0.68rem] font-semibold md:block", i === stage ? "text-ink" : "text-ink-3")}>{st}</p>
            </li>
          ))}
        </ol>
      )}

      <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_16rem]">
        <div>
          {app.status === "Offer made" && (
            <Callout tone="violet" icon={<PartyPopper className="h-4 w-4" />} title="Congratulations — you have an offer!">
              {app.scholarship > 0 && <p>Includes a {app.scholarship}% merit scholarship.</p>}
              <Button className="mt-2" size="sm" onClick={() => done(attempt(() => s.acceptOffer(app.id)), "Offer accepted — admissions will complete your enrolment")}>
                Accept offer
              </Button>
            </Callout>
          )}
          {app.status === "Docs requested" && (
            <Callout tone="amber" title="Action needed">
              {app.decisionNote || "Please upload the requested documents."}
            </Callout>
          )}
          {app.status === "Accepted" && <Callout tone="mint" title="Offer accepted">The admissions team will enrol you into your cohort shortly.</Callout>}
          {app.status === "Enrolled" && student && (
            <Callout tone="mint" icon={<CheckCircle2 className="h-4 w-4" />} title={`Welcome! Your student number is ${student.studentNo}`}>
              Your timetable, courses and invoices are now in the student app.
            </Callout>
          )}
          {app.status === "Rejected" && <Callout tone="rose" title="Application unsuccessful">{app.decisionNote}</Callout>}

          <div className="mt-4 flex items-center gap-3">
            <Progress value={pct} tone={pct === 100 ? "mint" : "brand"} />
            <span className="text-sm font-bold tabular-nums">{pct}%</span>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {docs.map((d) => {
              const needs = d.status === "Missing" || d.status === "Rejected";
              return (
                <div key={d.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.84rem] font-semibold text-ink">{d.type}</p>
                    <p className="truncate text-[0.72rem] text-ink-3">{d.note || d.fileName || "Not uploaded"}</p>
                  </div>
                  {needs && canUpload ? (
                    <Button size="sm" variant="soft" icon={<CloudUpload className="h-3.5 w-3.5" />} onClick={() => done(attempt(() => s.uploadDocument(app.id, d.type, `${d.type.toLowerCase().replace(/\s+/g, "-")}-v2.pdf`)), `${d.type} uploaded`)}>
                      Upload
                    </Button>
                  ) : (
                    <StatusBadge status={d.status} />
                  )}
                </div>
              );
            })}
          </div>
          {(app.status === "Draft" || app.status === "Docs requested") && (
            <div className="mt-4 flex gap-2">
              {app.status === "Draft" && (
                <Link href={`/apply/${program.code}`}>
                  <Button variant="secondary">Continue editing</Button>
                </Link>
              )}
              <Button variant="coral" onClick={() => done(attempt(() => s.submitApplication(app.id)), app.status === "Draft" ? "Application submitted" : "Documents sent to admissions")}>
                {app.status === "Draft" ? "Submit application" : "Send documents"}
              </Button>
            </div>
          )}
        </div>
        <div>
          <h3 className="text-[0.74rem] font-bold tracking-wide text-ink-3 uppercase">Messages</h3>
          {messages.length === 0 ? (
            <p className="mt-2 text-[0.8rem] text-ink-3">None yet.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {messages.map((n) => (
                <li key={n.id} className="rounded-xl bg-paper p-2.5 text-[0.78rem]">
                  <p className="font-semibold text-ink">{n.subject}</p>
                  <p className="mt-0.5 line-clamp-3 text-ink-2">{n.body}</p>
                  <p className="mt-1 text-[0.68rem] text-ink-3">
                    {fmtDateTime(n.createdAt)} · <Badge className="px-1.5 py-0 text-[0.62rem]">simulated email</Badge>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}
