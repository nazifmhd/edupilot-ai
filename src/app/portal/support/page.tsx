"use client";

import { useState } from "react";
import { CalendarPlus, LifeBuoy, Lock, Mail, MessageSquare } from "lucide-react";
import { attempt, useStore } from "@/lib/store";
import { addDays, fmtDateTime, relTime } from "@/lib/util";
import type { CaseCategory } from "@/lib/types";
import { PortalTitle, Tile, useStudent } from "@/components/portal-kit";
import { Button, done, Field, Input, Modal, Select, StatusBadge, Tabs, Textarea } from "@/components/ui";

const CATS: CaseCategory[] = ["Academic", "Wellbeing", "Financial", "Accommodation", "Technical"];

export default function PortalSupport() {
  const ctx = useStudent();
  const s = useStore();
  const [tab, setTab] = useState<"cases" | "notices">("cases");
  const [form, setForm] = useState(false);
  const [booking, setBooking] = useState(false);
  const [cat, setCat] = useState<CaseCategory>("Academic");
  const [subject, setSubject] = useState("");
  const [desc, setDesc] = useState("");
  const [kind, setKind] = useState<"Advising" | "Wellbeing" | "Finance" | "Academic">("Advising");
  const [slot, setSlot] = useState(1);
  if (!ctx) return null;
  const { student } = ctx;
  const cases = s.cases.filter((c) => c.studentId === student.id);
  const appts = s.appointments.filter((a) => a.studentId === student.id && a.status === "Booked");
  const notices = s.notifications.filter((n) => n.to === student.email);
  const staffFor = (k: string) => s.users.find((u) => u.role === (k === "Wellbeing" ? "counsellor" : k === "Finance" ? "finance" : "coordinator"))!;
  const slots = [1, 2, 3].map((d) => {
    const dt = addDays(new Date(), d);
    dt.setHours(10 + d, 0, 0, 0);
    return dt.toISOString();
  });

  return (
    <>
      <PortalTitle title="Support" back="/portal" />
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => setForm(true)} className="rounded-3xl bg-coral p-4 text-left text-white shadow-pop">
          <LifeBuoy className="h-6 w-6" />
          <p className="mt-2 text-sm font-bold">Ask for help</p>
          <p className="text-[0.72rem] text-white/80">Academic, wellbeing, money…</p>
        </button>
        <button onClick={() => setBooking(true)} className="rounded-3xl bg-white p-4 text-left shadow-card ring-1 ring-line">
          <CalendarPlus className="h-6 w-6 text-brand" />
          <p className="mt-2 text-sm font-bold text-ink">Book a meeting</p>
          <p className="text-[0.72rem] text-ink-3">Advisor or counsellor</p>
        </button>
      </div>

      {appts.length > 0 && (
        <Tile className="mt-3">
          <p className="text-[0.72rem] font-bold tracking-wide text-ink-3 uppercase">Upcoming</p>
          {appts.map((a) => (
            <p key={a.id} className="mt-1.5 text-sm">
              <b>{a.kind}</b> with {s.users.find((u) => u.id === a.staffId)?.name} · {fmtDateTime(a.start)}
            </p>
          ))}
        </Tile>
      )}

      <Tabs
        className="mt-5 w-full"
        value={tab}
        onChange={setTab}
        items={[
          { value: "cases", label: "My requests", count: cases.length },
          { value: "notices", label: "Notices", count: notices.length },
        ]}
      />
      {tab === "cases" ? (
        <ul className="mt-3 space-y-2">
          {cases.length === 0 && <p className="py-6 text-center text-sm text-ink-3">No requests yet.</p>}
          {cases.map((c) => (
            <li key={c.id}>
              <Tile className="!p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{c.subject}</p>
                  <StatusBadge status={c.status} />
                </div>
                <p className="mt-1 flex items-center gap-1 text-[0.72rem] text-ink-3">
                  {c.confidential && <Lock className="h-3 w-3" />} {c.ref} · {c.category} · {relTime(c.createdAt)}
                </p>
              </Tile>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-3 space-y-2">
          {notices.length === 0 && <p className="py-6 text-center text-sm text-ink-3">No notices.</p>}
          {notices.map((n) => (
            <li key={n.id}>
              <Tile className="!p-3.5">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {n.channel === "Email" ? <Mail className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />} {n.subject}
                </p>
                <p className="mt-1 text-[0.78rem] text-ink-2">{n.body}</p>
                <p className="mt-1 text-[0.68rem] text-ink-3">{relTime(n.createdAt)} · simulated</p>
              </Tile>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={form}
        onClose={() => setForm(false)}
        title="Ask for help"
        description="Wellbeing requests are confidential and only seen by student support."
        footer={
          <Button
            disabled={subject.trim().length < 4 || desc.trim().length < 10}
            onClick={() => {
              if (done(attempt(() => s.createCase({ studentId: student.id, category: cat, subject, description: desc, priority: "Normal" })), "Request sent — you'll hear back within 2 working days")) {
                setForm(false);
                setSubject("");
                setDesc("");
              }
            }}
          >
            Send request
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="Topic">
            {(id) => (
              <Select id={id} value={cat} onChange={(e) => setCat(e.target.value as CaseCategory)}>
                {CATS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Subject">{(id) => <Input id={id} value={subject} onChange={(e) => setSubject(e.target.value)} />}</Field>
          <Field label="How can we help?">{(id) => <Textarea id={id} rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} />}</Field>
        </div>
      </Modal>

      <Modal
        open={booking}
        onClose={() => setBooking(false)}
        title="Book a meeting"
        footer={
          <Button
            onClick={() => {
              if (done(attempt(() => s.bookAppointment({ studentId: student.id, staffId: staffFor(kind).id, start: slots[slot - 1], kind })), "Booked — a calendar invite was sent (simulated)")) setBooking(false);
            }}
          >
            Confirm booking
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="Type">
            {(id) => (
              <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
                {["Advising", "Academic", "Wellbeing", "Finance"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </Select>
            )}
          </Field>
          <p className="text-[0.8rem] text-ink-3">With {staffFor(kind).name}</p>
          <div className="grid gap-2">
            {slots.map((iso, i) => (
              <button key={iso} onClick={() => setSlot(i + 1)} className={`rounded-xl border p-3 text-left text-sm font-semibold ${slot === i + 1 ? "border-brand bg-brand-tint text-brand" : "border-line"}`}>
                {fmtDateTime(iso)}
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </>
  );
}
