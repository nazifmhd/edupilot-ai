"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, CheckCircle2, FileText, GraduationCap, Lock, Mail, Phone, Send, UserCheck, X, XCircle } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { applicationChecklist, canTransition, completeness, readyForOffer } from "@/lib/rules";
import { fmtDate, fmtDateTime, relTime } from "@/lib/util";
import { Guard } from "@/components/console-shell";
import { Assistant } from "@/components/assistant";
import { Avatar, Badge, Button, Callout, Card, CardHeader, cx, done, EmptyState, Field, Input, Modal, Progress, Select, StatusBadge, Textarea } from "@/components/ui";

export default function ApplicationPage() {
  return (
    <Guard perm="admissions.view" what="admissions">
      <ApplicationDetail />
    </Guard>
  );
}

type Decision = "offer" | "docs" | "reject" | null;

function ApplicationDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const me = useMe()!;
  const s = useStore();
  const app = s.applications.find((a) => a.id === id);
  const [decision, setDecision] = useState<Decision>(null);
  const [note, setNote] = useState("");
  const [scholarship, setScholarship] = useState(0);
  const [rejectDoc, setRejectDoc] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  if (!app) return <EmptyState title="Application not found" body="It may have been removed by a demo reset." action={<Link href="/console/admissions"><Button variant="secondary">Back to pipeline</Button></Link>} />;

  const program = s.programs.find((p) => p.id === app.programId)!;
  const docs = s.documents.filter((d) => d.applicationId === app.id);
  const checklist = applicationChecklist(app, docs, program);
  const pct = completeness(checklist);
  const ready = readyForOffer(app, docs, program);
  const manage = can(me, "admissions.manage");
  const history = s.audit.filter((e) => e.entityId === app.id).slice(0, 12);
  const mail = s.notifications.filter((n) => n.to === app.applicant.email).slice(0, 5);
  const student = app.studentId ? s.students.find((x) => x.id === app.studentId) : null;
  const name = `${app.applicant.firstName} ${app.applicant.lastName}`;

  const openDecision = (d: Decision) => {
    setNote(d === "docs" ? `Please upload: ${checklist.filter((c) => !c.ok && program.requiredDocs.includes(c.item as never)).map((c) => c.item).join(", ") || "the requested documents"}.` : "");
    setScholarship(0);
    setDecision(d);
  };

  const confirmDecision = () => {
    const to = decision === "offer" ? "Offer made" : decision === "docs" ? "Docs requested" : "Rejected";
    if (done(attempt(() => s.transitionApplication(app.id, to, note, decision === "offer" ? scholarship : undefined)), decision === "offer" ? "Offer sent (simulated email)" : decision === "docs" ? "Document request sent" : "Decision recorded")) setDecision(null);
  };

  return (
    <>
      <Link href="/console/admissions" className="mb-4 inline-flex items-center gap-1.5 text-[0.82rem] font-semibold text-ink-3 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Applications
      </Link>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={name} hue={(app.ref.charCodeAt(5) * 37) % 360} size={56} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-semibold text-ink">{name}</h1>
              <StatusBadge status={app.status} />
              {app.scholarship > 0 && <Badge tone="violet">{app.scholarship}% scholarship</Badge>}
            </div>
            <p className="mt-1 text-sm text-ink-3">
              {app.ref} · {program.name} · {app.source} · {app.submittedAt ? `submitted ${fmtDate(app.submittedAt)}` : "not submitted"}
            </p>
          </div>
        </div>
        {manage && (
          <div className="flex flex-wrap gap-2">
            {canTransition(app.status, "Under review") && app.status === "Submitted" && (
              <Button variant="secondary" onClick={() => done(attempt(() => s.transitionApplication(app.id, "Under review")), "Moved to review")}>
                Start review
              </Button>
            )}
            {canTransition(app.status, "Docs requested") && (
              <Button variant="secondary" icon={<Send className="h-4 w-4" />} onClick={() => openDecision("docs")}>
                Request documents
              </Button>
            )}
            {canTransition(app.status, "Rejected") && (
              <Button variant="ghost" className="text-rose" onClick={() => openDecision("reject")}>
                Decline
              </Button>
            )}
            {canTransition(app.status, "Offer made") && (
              <Button variant="primary" icon={ready.ok ? <GraduationCap className="h-4 w-4" /> : <Lock className="h-4 w-4" />} disabled={!ready.ok} title={ready.ok ? "" : ready.reasons.join("\n")} onClick={() => openDecision("offer")}>
                Make offer
              </Button>
            )}
            {app.status === "Offer made" && (
              <Button variant="secondary" onClick={() => done(attempt(() => s.acceptOffer(app.id)), "Offer accepted on the applicant's behalf")}>
                Record acceptance
              </Button>
            )}
            {app.status === "Accepted" && (
              <Button
                variant="coral"
                icon={<UserCheck className="h-4 w-4" />}
                onClick={() => {
                  const r = attempt(() => s.enrollApplicant(app.id));
                  if (done(r, "Enrolled — student record, cohort place and invoices created")) router.push(`/console/students/${r.value}`);
                }}
              >
                Enrol student
              </Button>
            )}
            {student && (
              <Link href={`/console/students/${student.id}`}>
                <Button variant="soft">Open student record →</Button>
              </Link>
            )}
          </div>
        )}
      </div>

      {canTransition(app.status, "Offer made") && !ready.ok && (
        <Callout tone="amber" icon={<Lock className="h-4 w-4" />} title="Offer blocked by admission rules" className="mt-5">
          <ul className="list-disc space-y-0.5 pl-5">
            {ready.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="mt-1.5 text-ink-3">These checks run in backend code — neither staff nor the AI assistant can override them.</p>
        </Callout>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Completeness checklist" subtitle="Calculated by rules, shared with the applicant and the Admissions Assistant" action={<span className="text-sm font-bold text-ink tabular-nums">{pct}%</span>} />
            <div className="px-5 pb-1">
              <Progress value={pct} tone={pct === 100 ? "mint" : pct >= 70 ? "brand" : "amber"} />
            </div>
            <ul className="divide-y divide-line-2 px-5 py-2">
              {checklist.map((c) => (
                <li key={c.item} className="flex items-start gap-3 py-2.5">
                  {c.ok ? <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-mint" /> : <XCircle className={cx("mt-0.5 h-4.5 w-4.5 shrink-0", c.blocking ? "text-rose" : "text-amber")} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">{c.item}</p>
                    <p className="text-[0.8rem] text-ink-3">{c.detail}</p>
                  </div>
                  {!c.ok && !c.blocking && <Badge tone="amber">Advisory</Badge>}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Documents" subtitle="Dummy files — verify or reject each one" icon={<FileText className="h-4 w-4" />} />
            <div className="grid gap-3 p-5 pt-0 sm:grid-cols-2">
              {docs.map((d) => (
                <div key={d.id} className={cx("rounded-2xl border p-3.5", d.status === "Verified" ? "border-mint/30 bg-mint-soft/40" : d.status === "Rejected" || d.status === "Missing" ? "border-rose/20 bg-rose-soft/30" : "border-line bg-white")}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink">{d.type}</p>
                      <p className="truncate text-[0.76rem] text-ink-3">{d.fileName ?? "Not uploaded"}</p>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                  {d.note && <p className="mt-2 text-[0.76rem] text-rose">{d.note}</p>}
                  {manage && d.status === "Uploaded" && (
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="primary" icon={<Check className="h-3.5 w-3.5" />} onClick={() => done(attempt(() => s.reviewDocument(d.id, "Verified")), `${d.type} verified`)}>
                        Verify
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<X className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setRejectDoc(d.id);
                          setRejectNote("");
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                  {manage && d.status === "Verified" && (
                    <button className="mt-2 text-[0.74rem] font-semibold text-ink-3 hover:text-ink" onClick={() => done(attempt(() => s.reviewDocument(d.id, "Uploaded")), "Verification undone")}>
                      Undo verification
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-sm font-bold text-ink">Applicant</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <Row k="Email" v={<span className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-ink-3" />{app.applicant.email}</span>} />
                <Row k="Phone" v={<span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-ink-3" />{app.applicant.phone || "—"}</span>} />
                <Row k="Date of birth" v={fmtDate(app.applicant.dob)} />
                <Row k="Previous study" v={app.applicant.previousSchool || "—"} />
                <Row k="Previous average" v={<span className={cx(app.applicant.previousAverage < program.minGrade && "font-semibold text-rose")}>{app.applicant.previousAverage}% (min {program.minGrade}%)</span>} />
              </dl>
              <h3 className="mt-4 text-[0.78rem] font-bold tracking-wide text-ink-3 uppercase">Personal statement</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{app.applicant.statement || <em className="text-ink-3">Not provided</em>}</p>
              {app.decisionNote && (
                <>
                  <h3 className="mt-4 text-[0.78rem] font-bold tracking-wide text-ink-3 uppercase">Decision note</h3>
                  <p className="mt-1.5 text-sm text-ink-2">{app.decisionNote}</p>
                </>
              )}
            </Card>
            <Card className="p-5">
              <h2 className="text-sm font-bold text-ink">Timeline</h2>
              {history.length === 0 ? (
                <p className="mt-3 text-sm text-ink-3">No activity recorded in this sandbox yet.</p>
              ) : (
                <ol className="mt-3 space-y-3 border-l border-line pl-4">
                  {history.map((e) => (
                    <li key={e.id} className="relative">
                      <span className="absolute top-1.5 -left-[1.3rem] h-2 w-2 rounded-full bg-brand" />
                      <p className="text-[0.82rem] text-ink">{e.detail}</p>
                      <p className="text-[0.72rem] text-ink-3">
                        {s.users.find((u) => u.id === e.actorId)?.name ?? "Applicant"} · {relTime(e.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
              {mail.length > 0 && (
                <>
                  <h3 className="mt-5 text-[0.78rem] font-bold tracking-wide text-ink-3 uppercase">Messages sent (simulated)</h3>
                  <ul className="mt-2 space-y-1.5">
                    {mail.map((n) => (
                      <li key={n.id} className="rounded-xl bg-paper px-3 py-2 text-[0.8rem]">
                        <span className="font-semibold text-ink">{n.subject}</span>
                        <span className="block text-[0.72rem] text-ink-3">{fmtDateTime(n.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          </div>
        </div>

        <Card className="flex h-[40rem] flex-col overflow-hidden xl:sticky xl:top-20">
          <Assistant
            agent="admissions"
            opts={{ applicationId: app.id }}
            title="Admissions Assistant"
            subtitle={`Reviewing ${app.ref}`}
            starters={["Is this application complete?", "What should I ask the applicant for?", "Draft a document request email"]}
            className="h-full"
          />
        </Card>
      </div>

      <Modal
        open={decision !== null}
        onClose={() => setDecision(null)}
        title={decision === "offer" ? `Make an offer to ${app.applicant.firstName}` : decision === "docs" ? "Request documents" : "Decline application"}
        description={decision === "offer" ? "A simulated offer email is sent and the applicant can accept from their portal." : decision === "docs" ? "The applicant is emailed (simulated) and can upload from their portal." : "This is a high-stakes decision made by staff, never by the AI."}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDecision(null)}>
              Cancel
            </Button>
            <Button variant={decision === "reject" ? "danger" : "primary"} onClick={confirmDecision} disabled={decision === "reject" && note.trim().length < 5}>
              {decision === "offer" ? "Send offer" : decision === "docs" ? "Send request" : "Decline"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {decision === "offer" && (
            <Field label="Scholarship" hint="Applied as a discount on tuition invoices at enrolment">
              {(fid) => (
                <Select id={fid} value={scholarship} onChange={(e) => setScholarship(Number(e.target.value))}>
                  {[0, 10, 15, 25, 50].map((v) => (
                    <option key={v} value={v}>
                      {v === 0 ? "No scholarship" : `${v}% merit scholarship`}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          <Field label={decision === "reject" ? "Reason (required)" : "Note to applicant"}>{(fid) => <Textarea id={fid} rows={4} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        </div>
      </Modal>

      <Modal
        open={rejectDoc !== null}
        onClose={() => setRejectDoc(null)}
        title="Reject document"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectDoc(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={rejectNote.trim().length < 3}
              onClick={() => {
                if (done(attempt(() => s.reviewDocument(rejectDoc!, "Rejected", rejectNote)), "Document rejected")) setRejectDoc(null);
              }}
            >
              Reject
            </Button>
          </>
        }
      >
        <Field label="Reason shown to the applicant">{(fid) => <Input id={fid} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="e.g. Scan is unreadable" />}</Field>
      </Modal>
    </>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-3">{k}</dt>
      <dd className="text-right font-medium text-ink">{v}</dd>
    </div>
  );
}
