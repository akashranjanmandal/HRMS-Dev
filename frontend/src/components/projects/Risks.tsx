"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Project, Risk } from "@/lib/projects";
import { day, Dialog, RecordForm, Section, Table, words } from "@/components/ui";

const LEVELS: [string, string][] = [["low", "Low"], ["medium", "Medium"], ["high", "High"]];
export const Level = ({ value }: { value: string }) => <span style={{ color: value === "high" ? "var(--color-bad)" : undefined, fontWeight: value === "high" ? 600 : undefined }}>{words(value)}</span>;

export function Risks({ p }: { p: Project }) {
  const [open, setOpen] = useState<Partial<Risk> | null>(null);
  return (
    <Section title="Risks and issues" actions={p.can.add_task && <button className="btn btn-ghost" onClick={() => setOpen({})}>Add</button>}>
      <Table rows={p.risks} empty="None." onOpen={p.can.plan ? setOpen : undefined} columns={[
        { head: "Title", cell: (r) => r.title }, { head: "Kind", cell: (r) => words(r.kind) }, { head: "Level", cell: (r) => <Level value={r.level} /> }, { head: "Action", cell: (r) => r.action }, { head: "Status", cell: (r) => (r.closed_on ? `Closed ${day(r.closed_on)}` : "Open") },
      ]} />
      {open && (
        <Dialog title={open.id ? "Change" : "Add risk or issue"} onClose={() => setOpen(null)}>
          <RecordForm submit="Save" onDone={() => setOpen(null)} initial={{ kind: "risk", level: "medium", ...open, closed: !!open.closed_on }}
            fields={[{ name: "title", label: "Title", required: true, wide: true }, { name: "kind", label: "Kind", type: "select", required: true, options: [["risk", "Risk, may happen"], ["issue", "Issue, has happened"]] }, { name: "level", label: "Level", type: "select", required: true, options: LEVELS }, { name: "action", label: "Action", type: "textarea" }, ...(open.id ? [{ name: "closed", label: "Closed", type: "checkbox" as const }] : [])]}
            save={(v) => (open.id ? api.put(`/api/pma/risks/${open.id}`, v) : api.post(`/api/pma/projects/${p.id}/risks`, v))} />
        </Dialog>
      )}
    </Section>
  );
}
