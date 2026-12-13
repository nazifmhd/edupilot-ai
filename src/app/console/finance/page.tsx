"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BellRing, Download, HandCoins, Sparkles, Wallet } from "lucide-react";
import { attempt, useMe, useStore } from "@/lib/store";
import { can } from "@/lib/rbac";
import { invoiceBalance, invoiceStatus, type InvoiceStatus } from "@/lib/rules";
import { feeSummary } from "@/lib/metrics";
import { download, fmtDate, money, relTime, toCsv } from "@/lib/util";
import type { Invoice, Payment } from "@/lib/types";
import { Guard } from "@/components/console-shell";
import { Assistant } from "@/components/assistant";
import { Avatar, Button, Card, done, Drawer, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, Stat, StatusBadge, Table, Tabs, Td, Th } from "@/components/ui";
import { Donut } from "@/components/charts";

export default function FinancePage() {
  return (
    <Guard perm="finance.view" what="fees and payments">
      <Finance />
    </Guard>
  );
}

function Finance() {
  const me = useMe()!;
  const s = useStore();
  const manage = can(me, "finance.manage");
  const [tab, setTab] = useState<"invoices" | "payments" | "plans">("invoices");
  const [status, setStatus] = useState<InvoiceStatus | "all">("Overdue");
  const [q, setQ] = useState("");
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Payment["method"]>("Bank transfer");
  const [assist, setAssist] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);

  const fees = useMemo(() => feeSummary(s), [s]);
  const rows = useMemo(
    () =>
      s.invoices
        .map((i) => ({ i, st: s.students.find((x) => x.id === i.studentId)!, status: invoiceStatus(i, s.payments), balance: invoiceBalance(i, s.payments) }))
        .filter((r) => r.st)
        .filter((r) => (status === "all" ? true : r.status === status))
        .filter((r) => `${r.st.firstName} ${r.st.lastName} ${r.i.number} ${r.st.studentNo}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.i.dueDate.localeCompare(b.i.dueDate)),
    [s.invoices, s.students, s.payments, status, q],
  );

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Fees & payments"
        description="Invoices, balances and payments. Balances and statuses are calculated by rules; payments here are recorded manually — there is no live payment gateway in the demo."
        actions={
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => download("invoices.csv", toCsv(rows.map((r) => ({ invoice: r.i.number, student: `${r.st.firstName} ${r.st.lastName}`, label: r.i.label, due: r.i.dueDate, amount: r.i.amount - r.i.discount, balance: r.balance, status: r.status }))))}>
            Export
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(4,1fr)_auto]">
        <Stat label="Billed to date" value={money(fees.billed)} icon={<Wallet className="h-4 w-4" />} />
        <Stat label="Collected" value={money(fees.collected)} tone="mint" hint={`${fees.rate}% collection rate`} />
        <Stat label="Outstanding" value={money(fees.outstanding)} tone="amber" hint={`${money(fees.upcoming)} not yet due`} />
        <Stat label="Overdue invoices" value={fees.overdue} tone="rose" />
        <Card className="flex items-center justify-center p-3">
          <Donut
            size={96}
            segments={[
              { label: "Paid", value: fees.paid, color: "var(--color-mint)" },
              { label: "Partial", value: fees.partially, color: "var(--color-amber)" },
              { label: "Due", value: fees.due, color: "var(--color-sky)" },
              { label: "Overdue", value: fees.overdue, color: "var(--color-rose)" },
            ]}
          />
        </Card>
      </div>

      <div className="mt-5">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: "invoices", label: "Invoices", count: s.invoices.length },
            { value: "payments", label: "Payments", count: s.payments.length },
            { value: "plans", label: "Fee plans", count: s.feePlans.length },
          ]}
        />
      </div>

      {tab === "invoices" && (
        <Card className="mt-4">
          <div className="flex flex-col gap-3 border-b border-line-2 p-4 md:flex-row">
            <SearchInput value={q} onChange={setQ} placeholder="Search student or invoice number" />
            <Select value={status} onChange={(e) => setStatus(e.target.value as InvoiceStatus | "all")} className="md:w-48" aria-label="Status">
              <option value="all">All statuses</option>
              {(["Overdue", "Due", "Partially paid", "Paid", "Cancelled"] as const).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </div>
          {rows.length === 0 ? (
            <EmptyState title="No invoices match" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Student</Th>
                  <Th>Invoice</Th>
                  <Th>Due</Th>
                  <Th>Amount</Th>
                  <Th>Balance</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, limit).map(({ i, st, status: stt, balance }) => (
                  <tr key={i.id} className="hover:bg-paper/50">
                    <Td>
                      <Link href={`/console/students/${st.id}?tab=fees`} className="flex items-center gap-2 font-semibold text-ink hover:text-brand">
                        <Avatar name={`${st.firstName} ${st.lastName}`} hue={st.hue} size={28} />
                        {st.firstName} {st.lastName}
                      </Link>
                    </Td>
                    <Td>
                      <span className="font-semibold">{i.number}</span>
                      <span className="block text-[0.72rem] text-ink-3">{i.label}</span>
                    </Td>
                    <Td>{fmtDate(i.dueDate)}</Td>
                    <Td className="tabular-nums">{money(i.amount - i.discount)}</Td>
                    <Td className="font-semibold tabular-nums">{money(balance)}</Td>
                    <Td>
                      <StatusBadge status={stt} />
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="ghost" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => setAssist(st.id)} aria-label="Ask Fee Support Assistant" />
                        {manage && balance > 0 && stt !== "Cancelled" && (
                          <>
                            {stt === "Overdue" && (
                              <Button size="sm" variant="secondary" icon={<BellRing className="h-3.5 w-3.5" />} onClick={() => done(attempt(() => s.sendReminder(i.id)), `Reminder emailed to ${st.firstName} (simulated)`)}>
                                Remind
                              </Button>
                            )}
                            <Button
                              size="sm"
                              icon={<HandCoins className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setPaying(i);
                                setAmount(String(balance));
                              }}
                            >
                              Record
                            </Button>
                          </>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {rows.length > limit && (
            <div className="border-t border-line-2 p-3 text-center">
              <Button variant="ghost" size="sm" onClick={() => setLimit(limit + 30)}>
                Show more ({rows.length - limit} remaining)
              </Button>
            </div>
          )}
        </Card>
      )}

      {tab === "payments" && (
        <Card className="mt-4">
          <Table>
            <thead>
              <tr>
                <Th>Reference</Th>
                <Th>Student</Th>
                <Th>Invoice</Th>
                <Th>Method</Th>
                <Th>Amount</Th>
                <Th>When</Th>
              </tr>
            </thead>
            <tbody>
              {[...s.payments]
                .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
                .slice(0, 40)
                .map((p) => {
                  const st = s.students.find((x) => x.id === p.studentId);
                  return (
                    <tr key={p.id}>
                      <Td className="font-mono text-[0.78rem]">{p.reference}</Td>
                      <Td>
                        {st?.firstName} {st?.lastName}
                      </Td>
                      <Td>{s.invoices.find((i) => i.id === p.invoiceId)?.number}</Td>
                      <Td>{p.method}</Td>
                      <Td className="font-semibold tabular-nums">{money(p.amount)}</Td>
                      <Td className="text-ink-3">{relTime(p.paidAt)}</Td>
                    </tr>
                  );
                })}
            </tbody>
          </Table>
        </Card>
      )}

      {tab === "plans" && (
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {s.feePlans.map((f) => {
            const p = s.programs.find((x) => x.id === f.programId)!;
            return (
              <Card key={f.id} className="p-5">
                <p className="text-[0.75rem] font-bold" style={{ color: p.accent }}>
                  {p.code}
                </p>
                <h3 className="font-bold text-ink">{f.name}</h3>
                <p className="font-display mt-2 text-2xl font-semibold">
                  {money(f.tuition)} <span className="text-sm font-normal text-ink-3">/ year</span>
                </p>
                <p className="text-[0.8rem] text-ink-3">+ {money(f.registration)} registration</p>
                <ul className="mt-3 space-y-1 text-[0.82rem]">
                  {f.installments.map((x) => (
                    <li key={x.label} className="flex justify-between">
                      <span className="text-ink-2">{x.label}</span>
                      <span className="font-semibold">
                        {Math.round(x.share * 100)}% · day {x.dueOffsetDays}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={paying !== null}
        onClose={() => setPaying(null)}
        title={`Record payment · ${paying?.number ?? ""}`}
        description="Recorded manually against the invoice. Amounts above the balance are rejected by the server-side rule."
        footer={
          <Button
            onClick={() => {
              if (done(attempt(() => s.recordPayment(paying!.id, Number(amount), method)), "Payment recorded — balance updated")) setPaying(null);
            }}
          >
            Record payment
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (USD)">{(id) => <Input id={id} type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
          <Field label="Method">
            {(id) => (
              <Select id={id} value={method} onChange={(e) => setMethod(e.target.value as Payment["method"])}>
                {(["Bank transfer", "Card", "Cash", "Sponsor"] as const).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      </Modal>

      <Drawer open={assist !== null} onClose={() => setAssist(null)} title="Fee Support Assistant" width="max-w-lg">
        {assist && (
          <div className="-mx-5 -my-4 h-[calc(100dvh-5rem)]">
            <Assistant agent="fees" opts={{ studentId: assist }} minimal className="h-full" starters={["Summarise this student's account", "Draft a friendly reminder for the overdue balance", "Can this student split the next instalment?"]} />
          </div>
        )}
      </Drawer>
    </>
  );
}

