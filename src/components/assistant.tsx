"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, BookOpen, Bot, ChevronDown, CircleAlert, Hand, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import { create } from "zustand";
import { AGENTS } from "@/lib/ai/agents";
import { runAgent } from "@/lib/ai/client";
import type { AgentResponse } from "@/lib/ai/shared";
import { useStore } from "@/lib/store";
import type { AgentKey, AgentOutput } from "@/lib/types";
import { Badge, Button, cx, Textarea } from "./ui";

/* Is the live model configured on the server? (Fetched once.) */
const useAiStatus = create<{ live: boolean | null; model: string; load: () => void }>((set, get) => ({
  live: null,
  model: "",
  load: () => {
    if (get().live !== null) return;
    set({ live: false });
    fetch("/api/ai")
      .then((r) => r.json())
      .then((d: { live: boolean; model: string }) => set({ live: d.live, model: d.model }))
      .catch(() => set({ live: false }));
  },
}));

export function AiModeBadge() {
  const { live, load } = useAiStatus();
  useEffect(load, [load]);
  if (live === null) return null;
  return live ? (
    <Badge tone="mint">
      <span className="dot-live h-1.5 w-1.5 rounded-full bg-mint" /> Live AI
    </Badge>
  ) : (
    <Badge tone="amber" className="cursor-help">
      <span title="No API key configured — assistants answer with deterministic rules and clearly say so.">Offline AI mode</span>
    </Badge>
  );
}

interface Turn {
  role: "user" | "assistant";
  text: string;
  response?: AgentResponse;
  runId?: string;
}

export function Assistant({
  agent,
  opts = {},
  title,
  subtitle,
  starters,
  className,
  renderExtra,
  onResult,
  initialQuestion,
  placeholder,
  minimal,
}: {
  agent: AgentKey;
  opts?: { applicationId?: string; courseId?: string; studentId?: string; subject?: string };
  title?: string;
  subtitle?: string;
  starters?: string[];
  className?: string;
  renderExtra?: (output: AgentOutput, runId: string) => ReactNode;
  onResult?: (r: AgentResponse, runId: string) => void;
  initialQuestion?: string;
  placeholder?: string;
  minimal?: boolean;
}) {
  const def = AGENTS[agent];
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const viewer = useStore((s) => s.users.find((u) => u.id === s.userId) ?? null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy]);

  // Reset the conversation when the subject changes (e.g. a different course).
  const key = `${agent}:${opts.courseId ?? ""}:${opts.applicationId ?? ""}:${opts.studentId ?? ""}`;
  useEffect(() => setTurns([]), [key]);

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    setQ("");
    const history = turns.slice(-4).map((t) => ({ role: t.role, content: t.role === "assistant" ? t.response?.output.answer ?? t.text : t.text }));
    setTurns((t) => [...t, { role: "user", text }]);
    setBusy(true);
    try {
      const { runId, response } = await runAgent(agent, text, { ...opts, viewer, history: agent === "learning" || agent === "admissions" ? history : undefined });
      setTurns((t) => [...t, { role: "assistant", text: response.output.answer, response, runId }]);
      onResult?.(response, runId);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialQuestion) void ask(initialQuestion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={cx("flex min-h-0 flex-col", className)}>
      {!minimal && (
        <div className="flex items-start justify-between gap-3 border-b border-line-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-violet text-white shadow-card">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{title ?? def.name}</p>
              <p className="truncate text-[0.74rem] text-ink-3">{subtitle ?? def.short}</p>
            </div>
          </div>
          <AiModeBadge />
        </div>
      )}

      <div ref={scroller} className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {turns.length === 0 && !busy && (
          <div className="animate-fade">
            <div className="rounded-2xl bg-paper p-3.5 text-[0.82rem] text-ink-2">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <ShieldCheck className="h-4 w-4 text-mint" /> What this assistant can see
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                {def.data.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <p className="mt-1.5 text-ink-3">Hands off to: {def.handoff}.</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {(starters ?? def.starters).map((s) => (
                <button key={s} onClick={() => ask(s)} className="rounded-full border border-line bg-white px-3 py-1.5 text-left text-[0.8rem] font-medium text-ink-2 transition hover:border-brand hover:text-brand">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="animate-rise flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-sm text-white">{t.text}</p>
            </div>
          ) : (
            <AnswerCard key={i} response={t.response!} runId={t.runId!} agent={agent} renderExtra={renderExtra} />
          ),
        )}

        {busy && (
          <div className="animate-fade flex items-center gap-2.5 rounded-2xl border border-line-2 bg-white p-3.5">
            <Bot className="h-4 w-4 text-brand" />
            <div className="flex-1 space-y-2">
              <p className="text-[0.78rem] font-semibold text-ink-3">Checking approved sources…</p>
              <div className="skeleton h-2.5 w-4/5" />
              <div className="skeleton h-2.5 w-3/5" />
            </div>
          </div>
        )}
      </div>

      <form
        className="border-t border-line-2 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(q);
        }}
      >
        <div className="relative">
          <Textarea
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask(q);
              }
            }}
            placeholder={placeholder ?? `Ask the ${def.name}…`}
            className="min-h-0 resize-none pr-12"
            rows={2}
            maxLength={1000}
            aria-label={`Ask the ${def.name}`}
          />
          <Button type="submit" size="icon" className="absolute right-2 bottom-2 h-8 w-8" disabled={!q.trim() || busy} aria-label="Send">
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-1.5 text-[0.68rem] text-ink-3">AI can make mistakes. It supports staff decisions and never changes records by itself.</p>
      </form>
    </div>
  );
}

const CONF: Record<AgentOutput["confidence"], { tone: "mint" | "amber" | "rose"; label: string }> = {
  high: { tone: "mint", label: "High confidence" },
  medium: { tone: "amber", label: "Medium confidence" },
  low: { tone: "rose", label: "Low confidence" },
};

export function AnswerCard({ response, runId, agent, renderExtra }: { response: AgentResponse; runId: string; agent: AgentKey; renderExtra?: (o: AgentOutput, runId: string) => ReactNode }) {
  const [trace, setTrace] = useState(false);
  const run = useStore((s) => s.aiRuns.find((r) => r.id === runId));
  const setFeedback = useStore((s) => s.setRunFeedback);
  const o = response.output;
  const m = response.meta;
  return (
    <div className="animate-rise rounded-2xl border border-line bg-white p-3.5 shadow-card">
      <div className="prose-answer text-sm leading-relaxed text-ink">
        {o.answer.split(/\n{2,}/).map((para, i) => (
          <Para key={i} text={para} />
        ))}
      </div>

      {o.checklist && o.checklist.length > 0 && agent === "admissions" && (
        <ul className="mt-3 space-y-1 rounded-xl bg-paper p-2.5 text-[0.8rem]">
          {o.checklist.map((c) => (
            <li key={c.item} className="flex items-start gap-2">
              <span className={cx("mt-1 h-2 w-2 shrink-0 rounded-full", c.ok ? "bg-mint" : "bg-rose")} />
              <span className="font-semibold text-ink">{c.item}</span>
              <span className="text-ink-3">— {c.detail}</span>
            </li>
          ))}
        </ul>
      )}

      {o.studyPlan && o.studyPlan.length > 0 && (
        <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {o.studyPlan.map((p, i) => (
            <li key={i} className="rounded-xl border border-line-2 bg-paper/60 px-3 py-2 text-[0.8rem]">
              <span className="font-bold text-brand">{p.day}</span> <span className="text-ink-2">{p.task}</span>
            </li>
          ))}
        </ol>
      )}

      {renderExtra?.(o, runId)}

      {o.handoff.needed && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber/25 bg-amber-soft/60 px-3 py-2 text-[0.8rem]">
          <Hand className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
          <p className="text-ink-2">
            <span className="font-semibold text-ink">Handed off to {o.handoff.to}.</span> {o.handoff.reason}
          </p>
        </div>
      )}

      {o.citations.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {o.citations.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1 rounded-lg bg-brand-tint px-2 py-1 text-[0.72rem] font-semibold text-brand-600 ring-1 ring-brand/10" title={c.id}>
              <BookOpen className="h-3 w-3" /> {c.title}
            </span>
          ))}
        </div>
      )}
      {o.citations.length === 0 && !o.handoff.needed && agent === "learning" && (
        <p className="mt-2 flex items-center gap-1 text-[0.72rem] text-amber">
          <CircleAlert className="h-3 w-3" /> No approved source cited
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line-2 pt-2.5">
        <Badge tone={CONF[o.confidence].tone}>{CONF[o.confidence].label}</Badge>
        {m.mode === "live" ? <Badge tone="brand">Live · {m.latencyMs} ms</Badge> : <Badge tone="amber">Offline rules mode</Badge>}
        {run?.kind === "awaiting-approval" && run.approval === "pending" && <Badge tone="violet">Awaiting approval</Badge>}
        {run?.approval === "approved" && <Badge tone="mint">Approved</Badge>}
        {run?.approval === "dismissed" && <Badge tone="neutral">Dismissed</Badge>}
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => setFeedback(runId, "up")} aria-label="Helpful" className={cx("rounded-lg p-1.5 transition hover:bg-paper-2", run?.feedback === "up" ? "text-mint" : "text-ink-3")}>
            <ThumbsUp className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setFeedback(runId, "down")} aria-label="Not helpful" className={cx("rounded-lg p-1.5 transition hover:bg-paper-2", run?.feedback === "down" ? "text-rose" : "text-ink-3")}>
            <ThumbsDown className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setTrace(!trace)} className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 text-[0.72rem] font-semibold text-ink-3 hover:bg-paper-2" aria-expanded={trace}>
            Trace <ChevronDown className={cx("h-3 w-3 transition", trace && "rotate-180")} />
          </button>
        </div>
      </div>
      {trace && (
        <dl className="animate-fade mt-2 grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-paper p-2.5 font-mono text-[0.7rem] text-ink-2">
          <dt className="text-ink-3">trace_id</dt>
          <dd className="truncate">{m.traceId}</dd>
          <dt className="text-ink-3">model</dt>
          <dd>{m.model}</dd>
          <dt className="text-ink-3">latency</dt>
          <dd>{m.latencyMs} ms</dd>
          <dt className="text-ink-3">tokens in / out</dt>
          <dd>
            {m.tokensIn} / {m.tokensOut}
          </dd>
          <dt className="text-ink-3">est. cost</dt>
          <dd>${m.costUsd.toFixed(4)}</dd>
          <dt className="text-ink-3">schema validation</dt>
          <dd>{m.validation}</dd>
          {m.reason && (
            <>
              <dt className="text-ink-3">note</dt>
              <dd className="col-span-1">{m.reason}</dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}

function Para({ text }: { text: string }) {
  const lines = text.split("\n");
  const bullets = lines.filter((l) => /^\s*[-•*]\s+/.test(l));
  if (bullets.length && bullets.length === lines.filter((l) => l.trim()).length)
    return (
      <ul className="list-disc space-y-0.5 pl-5">
        {bullets.map((b, i) => (
          <li key={i}>{b.replace(/^\s*[-•*]\s+/, "")}</li>
        ))}
      </ul>
    );
  if (bullets.length) {
    const head = lines.filter((l) => !/^\s*[-•*]\s+/.test(l)).join(" ");
    return (
      <>
        {head && <p>{head}</p>}
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {bullets.map((b, i) => (
            <li key={i}>{b.replace(/^\s*[-•*]\s+/, "")}</li>
          ))}
        </ul>
      </>
    );
  }
  return <p className="whitespace-pre-line">{text}</p>;
}
