"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Palette, RotateCcw } from "lucide-react";
import { attempt, useStore } from "@/lib/store";
import { Guard } from "@/components/console-shell";
import { Button, Card, CardHeader, done, Field, Input, Modal, PageHeader, toast } from "@/components/ui";
import { LogoMark } from "@/components/providers";

const PRESETS = [
  { name: "Aster (default)", primary: "#3e63dd", accent: "#ff6b57" },
  { name: "Evergreen", primary: "#0f7b5f", accent: "#f2a93b" },
  { name: "Royal", primary: "#5b3fd1", accent: "#ff7aa2" },
  { name: "Harbour", primary: "#0b6aa2", accent: "#ff8a3d" },
];

export default function SettingsPage() {
  return (
    <Guard perm="settings.manage" what="settings">
      <SettingsInner />
    </Guard>
  );
}

function SettingsInner() {
  const s = useStore();
  const router = useRouter();
  const [form, setForm] = useState(s.settings);
  const [confirm, setConfirm] = useState(false);

  return (
    <>
      <PageHeader eyebrow="Governance" title="Settings" description="White-label branding and demo controls." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardHeader title="Branding" subtitle="Each client sees the demo in their own name and colours" icon={<Palette className="h-4 w-4" />} />
          <div className="grid gap-4 p-5 pt-0 sm:grid-cols-2">
            <Field label="Institution name">{(id) => <Input id={id} value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} />}</Field>
            <Field label="Short name">{(id) => <Input id={id} value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} />}</Field>
            <Field label="Primary colour">
              {(id) => (
                <div className="flex gap-2">
                  <input type="color" value={form.primary} onChange={(e) => setForm({ ...form, primary: e.target.value })} className="h-10 w-12 cursor-pointer rounded-lg border border-line" aria-label="Primary colour picker" />
                  <Input id={id} value={form.primary} onChange={(e) => setForm({ ...form, primary: e.target.value })} />
                </div>
              )}
            </Field>
            <Field label="Accent colour">
              {(id) => (
                <div className="flex gap-2">
                  <input type="color" value={form.accent} onChange={(e) => setForm({ ...form, accent: e.target.value })} className="h-10 w-12 cursor-pointer rounded-lg border border-line" aria-label="Accent colour picker" />
                  <Input id={id} value={form.accent} onChange={(e) => setForm({ ...form, accent: e.target.value })} />
                </div>
              )}
            </Field>
            <div className="sm:col-span-2">
              <p className="text-[0.8rem] font-semibold text-ink-2">Presets</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button key={p.name} onClick={() => setForm({ ...form, primary: p.primary, accent: p.accent })} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-[0.8rem] font-semibold hover:border-ink-3/40">
                    <span className="h-4 w-4 rounded-full" style={{ background: p.primary }} />
                    <span className="h-4 w-4 rounded-full" style={{ background: p.accent }} />
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-2 sm:col-span-2">
              <input type="checkbox" checked={form.poweredBy} onChange={(e) => setForm({ ...form, poweredBy: e.target.checked })} className="h-4 w-4" /> Show “EduPilot AI” under the logo
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <Button
                onClick={() => {
                  if (!/^#[0-9a-f]{6}$/i.test(form.primary) || !/^#[0-9a-f]{6}$/i.test(form.accent)) return toast.error("Colours must be hex values like #3e63dd");
                  done(attempt(() => s.updateSettings(form)), "Branding updated everywhere");
                }}
              >
                Save branding
              </Button>
              <Button variant="ghost" onClick={() => setForm(s.settings)}>
                Discard
              </Button>
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="p-5" style={{ background: `linear-gradient(135deg, ${form.primary}, ${form.primary}cc)` }}>
              <div className="flex items-center gap-2.5 rounded-2xl bg-white/95 p-3">
                <LogoMark size={34} />
                <div className="leading-tight">
                  <p className="font-display font-semibold text-ink">{form.shortName}</p>
                  <p className="text-[0.66rem] font-bold tracking-[0.12em] text-ink-3 uppercase">{form.poweredBy ? "EduPilot AI" : "Student platform"}</p>
                </div>
              </div>
              <button className="mt-3 rounded-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: form.accent }}>
                Accent button
              </button>
            </div>
            <p className="p-4 text-[0.78rem] text-ink-3">Live preview · save to apply across the console, student app and applicant site.</p>
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">Demo data</h2>
            <p className="mt-1 text-[0.82rem] text-ink-2">Restore the seeded scenario: 30–100 records per entity, deterministic seed, two timetable clashes, one incomplete application and one at-risk student.</p>
            <Button variant="danger" className="mt-3" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setConfirm(true)}>
              Reset demo data
            </Button>
          </Card>
        </div>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reset demo data?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                s.reset();
                setConfirm(false);
                router.push("/");
                toast.success("Demo reset");
              }}
            >
              Reset
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">Everything created in this browser is replaced with the original synthetic dataset. Other viewers are unaffected.</p>
      </Modal>
    </>
  );
}
