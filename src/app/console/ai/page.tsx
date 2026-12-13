"use client";

import { useEffect, useState } from "react";
import { Bot, CheckCircle2, Hand, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { AGENTS, MODEL } from "@/lib/ai/agents";
import { fmtDateTime, relTime, sum } from "@/lib/util";
import type { AgentKey, AiRun } from "@/lib/types";
import { Guard } from "@/components/console-shell";
import { Assistant } from "@/components/assistant";
import { Badge, Button, Card, cx, done, Drawer, EmptyState, PageHeader, Stat, Table, Tabs, Td, Th } from "@/components/ui";

const KIND_TONE = { suggestion: "sky", draft: "amber", completed: "mint", "awaiting-approval": "violet" } as const;

export default function AiPage() {
  return (
    <Guard perm="ai.runs.view" what="AI activity">
      <AiHub />
    </Guard>
  );
}

function AiHub() {
  const me = useMe()!;
  const s = useStore();
  const [tab, setTab] = useState<"assistants" | "runs">("assistants");
  const [tryAgent, setTryAgent] = useState<AgentKey | null>(null);
  const [run, setRun] = useState<AiRun | null>(null);
  const log = s.log;
  useEffect(() => log("ai.activity_view", "ai_run", `${me.name} reviewed AI activity`), [log, me.name]);

  const runs = s.aiRuns;
  const live = runs.filter((r) => r.mode === "live");
  const rated = runs.filter((r) => r.feedback);
  const sampleCourse = s.courses[0]?.id;
  const sampleStudent = s.students.find((x) => x.firstName === "Jordan")?.id;

  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="AI assistants"
        description="Five assistants with written contracts: what they may see, the structured output they must return, and who they hand off to. Every run is traced; nothing changes a record without a person."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Runs" value={runs.length} icon={<Bot className="h-4 w-4" />} />
        <Stat label="Live model runs" value={live.length} tone="brand" hint={live.length ? MODEL : "offline rules mode"} />
        <Stat label="Awaiting approval" value={runs.filter((r) => r.approval === "pending").length} tone="violet" />
        <Stat label="Helpful rating" value={rated.length ? `${Math.round((rated.filter((r) => r.feedback === "up").length / rated.length) * 100)}%` : "—"} tone="mint" />
        <Stat label="Est. model cost" value={`$${sum(runs.map((r) => r.costUsd)).toFixed(3)}`} tone="amber" hint={live.length ? `avg ${Math.round(sum(live.map((r) => r.latencyMs)) / live.length)} ms` : undefined} />
      </div>

      <div className="mt-5">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: "assistants", label: "Assistants & contracts" },
            { value: "runs", label: "Run log", count: runs.length },
          ]}
        />
      </div>

      {tab === "assistants" ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {Object.values(AGENTS).map((a) => {
            const n = runs.filter((r) => r.agent === a.key);
            return (
              <Card key={a.key} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand to-violet text-white shadow-card">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-ink">{a.name}</h3>
                    <p className="text-[0.82rem] text-ink-2">{a.purpose}</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 text-[0.8rem] sm:grid-cols-2">
                  <div className="rounded-xl bg-paper p-3">
                    <p className="flex items-center gap-1 font-bold text-ink">
                      <ShieldCheck className="h-3.5 w-3.5 text-mint" /> Permitted data
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-2">
                      {a.data.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-paper p-3">
                    <p className="flex items-center gap-1 font-bold text-ink">
                      <Hand className="h-3.5 w-3.5 text-amber" /> Hand-off &amp; approval
                    </p>
                    <p className="mt-1 text-ink-2">Hands off to {a.handoff}.</p>
                    <p className="text-ink-2">{a.approval ? "Output awaits staff approval before any action." : "Informational — no records change."}</p>
                  </div>
                </div>
                <p className="mt-3 text-[0.75rem] text-ink-3">
                  Output: schema-validated JSON (answer, confidence, citations, hand-off{a.key === "progress" ? ", risk, interventions" : a.key === "timetable" ? ", proposals" : a.key === "admissions" ? ", checklist" : a.key === "learning" ? ", study plan" : ""}). Fallback: deterministic rules on timeout, refusal or invalid output.
                </p>
                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="text-[0.78rem] text-ink-3">{n.length} runs</span>
                  <Button size="sm" variant="soft" onClick={() => setTryAgent(a.key)}>
                    Try it
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : runs.length === 0 ? (
        <Card className="mt-4">
          <EmptyState icon={<Bot className="h-6 w-6" />} title="No AI runs yet" body="Ask any assistant a question — every run appears here with its trace." />
        </Card>
      ) : (
        <Card className="mt-4 overflow-hidden">
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Assistant</Th>
                <Th>Prompt</Th>
                <Th>Status</Th>
                <Th>Mode</Th>
                <Th>Validation</Th>
                <Th>Feedback</Th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id} className="cursor-pointer hover:bg-paper/50" onClick={() => setRun(r)}>
                  <Td className="whitespace-nowrap text-ink-3">{relTime(r.createdAt)}</Td>
                  <Td className="whitespace-nowrap font-semibold">{AGENTS[r.agent].name}</Td>
                  <Td className="max-w-xs truncate">{r.prompt}</Td>
                  <Td>
                    <Badge tone={KIND_TONE[r.kind]}>{r.approval === "pending" ? "awaiting approval" : r.approval === "dismissed" ? "dismissed" : r.kind.replace("-", " ")}</Badge>
                  </Td>
                  <Td>{r.mode === "live" ? <Badge tone="brand">live</Badge> : <Badge tone="amber">offline</Badge>}</Td>
                  <Td>
                    <Badge tone={r.validation === "passed" ? "mint" : r.validation === "repaired" ? "amber" : "rose"}>{r.validation}</Badge>
                  </Td>
                  <Td>{r.feedback === "up" ? <ThumbsUp className="h-4 w-4 text-mint" /> : r.feedback === "down" ? <ThumbsDown className="h-4 w-4 text-rose" /> : <span className="text-ink-3">—</span>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Drawer open={tryAgent !== null} onClose={() => setTryAgent(null)} title={tryAgent ? AGENTS[tryAgent].name : ""} width="max-w-lg">
        {tryAgent && (
          <div className="-mx-5 -my-4 h-[calc(100dvh-5rem)]">
            <Assistant
              agent={tryAgent}
              minimal
              className="h-full"
              opts={tryAgent === "learning" ? { courseId: sampleCourse } : tryAgent === "progress" ? { studentId: sampleStudent, subject: sampleStudent } : tryAgent === "fees" ? { studentId: s.students[0]?.id } : {}}
            />
          </div>
        )}
      </Drawer>

      <Drawer open={run !== null} onClose={() => setRun(null)} title="Run trace" width="max-w-lg">
        {run && <RunDetail id={run.id} canApprove={can(me, "ai.approve")} />}
      </Drawer>
    </>
  );
}

function RunDetail({ id, canApprove }: { id: string; canApprove: boolean }) {
  const r = useStore((s) => s.aiRuns.find((x) => x.id === id));
  const actor = useStore((s) => s.users.find((u) => u.id === r?.actorId));
  const resolve = useStore((s) => s.resolveRun);
  if (!r) return null;
  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className="text-[0.72rem] font-bold tracking-wide text-ink-3 uppercase">Prompt</p>
        <p className="mt-1 text-ink">{r.prompt}</p>
        <p className="mt-1 text-[0.75rem] text-ink-3">
          {actor?.name ?? "Public visitor"} · {fmtDateTime(r.createdAt)}
        </p>
      </div>
      <div>
        <p className="text-[0.72rem] font-bold tracking-wide text-ink-3 uppercase">Answer</p>
        <p className="mt-1 whitespace-pre-line text-ink-2">{r.output.answer}</p>
        {r.output.interventions && r.output.interventions.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-ink-2">
            {r.output.interventions.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        )}
        {r.output.citations.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {r.output.citations.map((c) => (
              <Badge key={c.id} tone="brand">
                {c.title}
              </Badge>
            ))}
          </div>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl bg-paper p-3 font-mono text-[0.74rem]">
        {[
          ["trace_id", r.traceId],
          ["model", r.model],
          ["mode", r.mode],
          ["latency", `${r.latencyMs} ms`],
          ["tokens", `${r.tokensIn} in / ${r.tokensOut} out`],
          ["cost", `$${r.costUsd.toFixed(4)}`],
          ["validation", r.validation],
          ["confidence", r.output.confidence],
          ["handoff", r.output.handoff.needed ? r.output.handoff.to ?? "yes" : "no"],
          ["feedback", r.feedback ?? "—"],
        ].map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-3">{k}</dt>
            <dd className="truncate">{v}</dd>
          </div>
        ))}
      </dl>
      {r.error && <p className="text-[0.78rem] text-amber">Fallback note: {r.error}</p>}
      {r.approval === "pending" && canApprove && (
        <div className="flex gap-2">
          <Button icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => done(attempt(() => resolve(r.id, "approved")), "Approved")}>
            Approve
          </Button>
          <Button variant="secondary" onClick={() => done(attempt(() => resolve(r.id, "dismissed")), "Dismissed")}>
            Dismiss
          </Button>
        </div>
      )}
      <p className={cx("text-[0.75rem] text-ink-3")}>Prompts and outputs are stored per workspace for audit. Wellbeing case notes are never sent to any assistant.</p>
    </div>
  );
}

