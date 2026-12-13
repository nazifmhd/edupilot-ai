"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useStore } from "@/lib/store";
import { download, fmtDateTime, toCsv } from "@/lib/util";
import { Guard } from "@/components/console-shell";
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, SearchInput, Select, Table, Td, Th } from "@/components/ui";

export default function AuditPage() {
  return (
    <Guard perm="audit.view" what="the audit log">
      <Audit />
    </Guard>
  );
}

function Audit() {
  const s = useStore();
  const [q, setQ] = useState("");
  const [entity, setEntity] = useState("all");
  const [actor, setActor] = useState("all");
  const entities = [...new Set(s.audit.map((a) => a.entity))].sort();
  const rows = useMemo(
    () =>
      s.audit
        .filter((a) => (entity === "all" ? true : a.entity === entity))
        .filter((a) => (actor === "all" ? true : (a.actorId ?? "public") === actor))
        .filter((a) => `${a.action} ${a.detail}`.toLowerCase().includes(q.toLowerCase())),
    [s.audit, entity, actor, q],
  );
  const name = (id: string | null) => s.users.find((u) => u.id === id)?.name ?? "Public applicant";

  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="Audit log"
        description="Every sign-in, record change, AI approval and restricted-record view, with who did it and when."
        actions={
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => download("audit-log.csv", toCsv(rows.map((a) => ({ at: a.createdAt, actor: name(a.actorId), action: a.action, entity: a.entity, detail: a.detail }))))}>
            Export
          </Button>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-line-2 p-4 md:flex-row">
          <SearchInput value={q} onChange={setQ} placeholder="Search actions or details" />
          <Select value={entity} onChange={(e) => setEntity(e.target.value)} className="md:w-48" aria-label="Entity">
            <option value="all">All entities</option>
            {entities.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </Select>
          <Select value={actor} onChange={(e) => setActor(e.target.value)} className="md:w-56" aria-label="Actor">
            <option value="all">Anyone</option>
            <option value="public">Public applicant</option>
            {s.users
              .filter((u) => s.audit.some((a) => a.actorId === u.id))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </Select>
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No events match" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Actor</Th>
                <Th>Action</Th>
                <Th>Detail</Th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 150).map((a) => {
                const u = s.users.find((x) => x.id === a.actorId);
                return (
                  <tr key={a.id}>
                    <Td className="whitespace-nowrap text-ink-3">{fmtDateTime(a.createdAt)}</Td>
                    <Td>
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <Avatar name={name(a.actorId)} hue={u?.hue ?? 30} size={24} />
                        {name(a.actorId)}
                      </span>
                    </Td>
                    <Td>
                      <Badge tone={a.action.startsWith("ai.") ? "violet" : a.action.includes("restricted") ? "rose" : a.action.startsWith("session") ? "neutral" : "brand"}>
                        <span className="font-mono">{a.action}</span>
                      </Badge>
                    </Td>
                    <Td className="text-ink-2">{a.detail}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
