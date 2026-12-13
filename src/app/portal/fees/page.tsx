"use client";

import { CreditCard } from "lucide-react";
import { useStore } from "@/lib/store";
import { invoiceBalance, invoiceStatus } from "@/lib/rules";
import { fmtDate, money, sum } from "@/lib/util";
import { PortalTitle, Tile, useStudent } from "@/components/portal-kit";
import { Assistant } from "@/components/assistant";
import { Button, StatusBadge, toast } from "@/components/ui";

export default function PortalFees() {
  const ctx = useStudent();
  const s = useStore();
  if (!ctx) return null;
  const invoices = s.invoices.filter((i) => i.studentId === ctx.student.id && !i.cancelled).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const outstanding = sum(invoices.map((i) => invoiceBalance(i, s.payments)));
  const paid = sum(s.payments.filter((p) => p.studentId === ctx.student.id).map((p) => p.amount));

  return (
    <>
      <PortalTitle title="Fees" />
      <div className="rounded-3xl bg-ink p-5 text-white shadow-pop">
        <p className="text-[0.72rem] font-bold tracking-[0.14em] uppercase opacity-70">Balance</p>
        <p className="font-display mt-1 text-4xl font-semibold tabular-nums">{money(outstanding)}</p>
        <p className="mt-1 text-[0.8rem] text-white/70">
          {money(paid)} paid so far{ctx.student.scholarship ? ` · ${ctx.student.scholarship}% scholarship applied` : ""}
        </p>
        <Button variant="coral" className="mt-4 w-full" icon={<CreditCard className="h-4 w-4" />} onClick={() => toast.info("Online payments are disabled in this demo — no live payment integration.")}>
          Pay now
        </Button>
      </div>

      <ul className="mt-4 space-y-2">
        {invoices.map((i) => (
          <li key={i.id}>
            <Tile className="flex items-center justify-between gap-3 !p-3.5">
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">{i.label}</span>
                <span className="text-[0.72rem] text-ink-3">
                  {i.number} · due {fmtDate(i.dueDate, { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold tabular-nums">{money(invoiceBalance(i, s.payments))}</span>
                <StatusBadge status={invoiceStatus(i, s.payments)} />
              </span>
            </Tile>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 mb-2 text-[0.78rem] font-bold tracking-wide text-ink-3 uppercase">Questions about fees?</h2>
      <div className="h-[28rem] rounded-3xl border border-line bg-white shadow-card">
        <Assistant agent="fees" title="Fee Support Assistant" subtitle="Explains invoices · account changes go to finance" className="h-full" starters={["Why is my balance this amount?", "When is my next payment due?", "Can I split my next payment into two?"]} />
      </div>
    </>
  );
}
