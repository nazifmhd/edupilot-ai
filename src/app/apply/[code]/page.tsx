"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CloudUpload, FileText, Wand2 } from "lucide-react";
import { attempt, useStore } from "@/lib/store";
import { applicationChecklist, completeness } from "@/lib/rules";
import type { Applicant } from "@/lib/types";
import { Button, Callout, Card, cx, done, EmptyState, Field, Input, Progress, StatusBadge, Textarea } from "@/components/ui";

const STEPS = ["Your details", "Previous study", "Personal statement", "Documents", "Review & submit"];

const SAMPLE: Applicant = {
  firstName: "Alex",
  lastName: "Morgan",
  email: "alex.morgan@example.com",
  phone: "+1 555 0142",
  dob: "2007-04-18",
  previousSchool: "Lakeside Secondary School",
  previousAverage: 82,
  statement:
    "I have been building small games and websites since I was fourteen, and last year I led my school's robotics club to a regional final. I want to study computer science to understand the theory behind what I build, and to learn how to design software that is reliable and accessible.",
};

const EMPTY: Applicant = { firstName: "", lastName: "", email: "", phone: "", dob: "", previousSchool: "", previousAverage: 0, statement: "" };

export default function ApplyWizard() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const s = useStore();
  const program = s.programs.find((p) => p.code === code);
  const existing = s.applications.find((a) => s.applicantAppIds.includes(a.id) && a.programId === program?.id && a.status === "Draft");
  const [appId, setAppId] = useState<string | null>(existing?.id ?? null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Applicant>(existing?.applicant ?? EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!program) return <EmptyState title="Programme not found" action={<Link href="/apply"><Button variant="secondary">All programmes</Button></Link>} />;

  const app = appId ? s.applications.find((a) => a.id === appId) : null;
  const docs = app ? s.documents.filter((d) => d.applicationId === app.id) : [];
  const checklist = app ? applicationChecklist({ ...app, applicant: form }, docs, program) : [];
  const set = <K extends keyof Applicant>(k: K, v: Applicant[K]) => setForm((f) => ({ ...f, [k]: v }));

  const validate = (i: number) => {
    const e: Record<string, string> = {};
    if (i === 0) {
      if (!form.firstName.trim()) e.firstName = "Enter your first name";
      if (!form.lastName.trim()) e.lastName = "Enter your last name";
      if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Enter a valid email address";
      if (!form.dob) e.dob = "Enter your date of birth";
    }
    if (i === 1) {
      if (!form.previousSchool.trim()) e.previousSchool = "Enter your previous school or college";
      if (!(form.previousAverage > 0 && form.previousAverage <= 100)) e.previousAverage = "Enter an average between 1 and 100";
    }
    if (i === 2 && form.statement.trim().length < 80) e.statement = `At least 80 characters (currently ${form.statement.trim().length})`;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (step < 3 && !validate(step)) return;
    if (!appId) {
      const r = attempt(() => s.startApplication(program.id, form));
      if (!done(r, "Draft saved — you can come back any time")) return;
      setAppId(r.value);
    } else if (step < 3) {
      done(attempt(() => s.updateApplicant(appId, form)));
    }
    setStep((x) => Math.min(x + 1, STEPS.length - 1));
  };

  const submit = () => {
    if (!appId) return;
    attempt(() => s.updateApplicant(appId, form));
    if (done(attempt(() => s.submitApplication(appId)), "Application submitted — check “My applications” for updates")) router.push("/apply/status");
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/apply" className="inline-flex items-center gap-1.5 text-[0.82rem] font-semibold text-ink-3 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Programmes
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.72rem] font-bold tracking-[0.14em] text-coral uppercase">Application · {program.code}</p>
          <h1 className="font-display text-3xl font-semibold text-ink">{program.name}</h1>
        </div>
        {step < 3 && (
          <Button variant="ghost" size="sm" icon={<Wand2 className="h-3.5 w-3.5" />} onClick={() => setForm(SAMPLE)}>
            Fill with sample data
          </Button>
        )}
      </div>

      <ol className="mt-6 grid grid-cols-5 gap-2">
        {STEPS.map((t, i) => (
          <li key={t}>
            <div className={cx("h-1.5 rounded-full transition", i <= step ? "bg-brand" : "bg-line")} />
            <p className={cx("mt-1.5 hidden text-[0.72rem] font-semibold sm:block", i === step ? "text-brand" : "text-ink-3")}>{t}</p>
          </li>
        ))}
      </ol>

      <Card className="mt-5 p-6">
        <h2 className="text-lg font-bold text-ink">{STEPS[step]}</h2>

        {step === 0 && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="First name" required error={errors.firstName}>{(id) => <Input id={id} value={form.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="given-name" />}</Field>
            <Field label="Last name" required error={errors.lastName}>{(id) => <Input id={id} value={form.lastName} onChange={(e) => set("lastName", e.target.value)} autoComplete="family-name" />}</Field>
            <Field label="Email" required error={errors.email}>{(id) => <Input id={id} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" />}</Field>
            <Field label="Phone">{(id) => <Input id={id} value={form.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" />}</Field>
            <Field label="Date of birth" required error={errors.dob}>{(id) => <Input id={id} type="date" value={form.dob} onChange={(e) => set("dob", e.target.value)} />}</Field>
          </div>
        )}

        {step === 1 && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Previous school or college" required error={errors.previousSchool}>{(id) => <Input id={id} value={form.previousSchool} onChange={(e) => set("previousSchool", e.target.value)} />}</Field>
            <Field label="Final average (%)" required error={errors.previousAverage} hint={`This programme requires at least ${program.minGrade}%`}>
              {(id) => <Input id={id} type="number" min={1} max={100} value={form.previousAverage || ""} onChange={(e) => set("previousAverage", Number(e.target.value))} />}
            </Field>
            {form.previousAverage > 0 && form.previousAverage < program.minGrade && (
              <Callout tone="amber" className="sm:col-span-2" title="Below the minimum entry grade">
                You can still submit, but the admissions team will not be able to make an offer unless your results meet the {program.minGrade}% minimum.
              </Callout>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="mt-4">
            <Field label="Why do you want to study this programme?" required error={errors.statement} hint="A few sentences is fine for the demo (80+ characters)">
              {(id) => <Textarea id={id} rows={8} value={form.statement} onChange={(e) => set("statement", e.target.value)} />}
            </Field>
          </div>
        )}

        {step === 3 && app && (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-ink-2">Uploads are simulated — clicking a card attaches a dummy file so you can follow the review flow.</p>
            {docs.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => done(attempt(() => s.uploadDocument(app.id, d.type, `${d.type.toLowerCase().replace(/\s+/g, "-")}-${form.lastName.toLowerCase() || "applicant"}.pdf`)), `${d.type} attached`)}
                className={cx("flex w-full items-center gap-4 rounded-2xl border-2 border-dashed p-4 text-left transition", d.fileName ? "border-mint/40 bg-mint-soft/40" : "border-line hover:border-brand hover:bg-brand-tint")}
              >
                <span className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-xl", d.fileName ? "bg-mint text-white" : "bg-paper-2 text-ink-3")}>{d.fileName ? <Check className="h-5 w-5" /> : <CloudUpload className="h-5 w-5" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-ink">{d.type}</span>
                  <span className="block truncate text-[0.78rem] text-ink-3">{d.fileName ?? "Click to attach a sample PDF"}</span>
                </span>
                <StatusBadge status={d.status} />
              </button>
            ))}
          </div>
        )}

        {step === 4 && app && (
          <div className="mt-4">
            <div className="flex items-center gap-3">
              <Progress value={completeness(checklist)} tone={completeness(checklist) === 100 ? "mint" : "brand"} />
              <span className="text-sm font-bold tabular-nums">{completeness(checklist)}%</span>
            </div>
            <ul className="mt-4 space-y-2">
              {checklist.map((c) => (
                <li key={c.item} className="flex items-start gap-2.5 text-sm">
                  {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint" /> : <FileText className="mt-0.5 h-4 w-4 shrink-0 text-amber" />}
                  <span>
                    <span className="font-semibold text-ink">{c.item}</span> <span className="text-ink-3">— {c.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
            {checklist.some((c) => !c.ok) && (
              <Callout tone="brand" className="mt-4" title="You can submit now and finish later">
                Missing items show in “My applications”, and the admissions team may request them before deciding.
              </Callout>
            )}
          </div>
        )}

        <div className="mt-8 flex justify-between gap-3 border-t border-line-2 pt-5">
          <Button variant="secondary" onClick={() => setStep((x) => Math.max(0, x - 1))} disabled={step === 0}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={next}>
              {step === 3 ? "Review" : "Continue"} <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="coral" onClick={submit}>
              Submit application
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
