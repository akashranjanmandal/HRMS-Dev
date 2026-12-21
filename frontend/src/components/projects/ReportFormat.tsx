"use client";

import { useState } from "react";
import { ArrowUp, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAction, useData } from "@/lib/data";
import { Dialog, Load, Problem } from "@/components/ui";

interface Part { title: string; source: string }
interface Format { sections: Part[]; sources: Record<string, string> }

/** The headings of a project's monthly report, and what fills each one. */
export function ReportFormat({ id, onClose }: { id: number; onClose: () => void }) {
  const format = useData<Format>(`/api/pma/projects/${id}/report-format`);
  const [draft, setDraft] = useState<Part[] | null>(null);
  const { busy, error, run } = useAction();
  return (
    <Dialog title="Report format" wide onClose={onClose}>
      <Load from={format}>{({ sections, sources }) => {
        const parts = draft ?? sections;
        const change = (i: number, v: Partial<Part>) => setDraft(parts.map((p, n) => (n === i ? { ...p, ...v } : p)));
        return (
          <div className="grid gap-4">
            {parts.map((p, i) => (
              <div key={i} className="grid grid-cols-[1fr_44px_44px] sm:grid-cols-[1fr_1fr_44px_44px] gap-2">
                <input className="input max-sm:col-span-3" aria-label={`Heading ${i + 1}`} maxLength={200} value={p.title} onChange={(e) => change(i, { title: e.target.value })} />
                <select className="input" aria-label={`Filled with ${i + 1}`} value={p.source} onChange={(e) => change(i, { source: e.target.value })}><option value="">Written by hand</option>{Object.entries(sources).map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select>
                <button className="grid place-items-center disabled:opacity-30" aria-label="Move up" disabled={!i} onClick={() => setDraft(parts.map((x, n) => (n === i - 1 ? parts[i] : n === i ? parts[i - 1] : x)))}><ArrowUp size={19} /></button>
                <button className="grid place-items-center disabled:opacity-30" aria-label="Remove" disabled={parts.length === 1} onClick={() => setDraft(parts.filter((_, n) => n !== i))}><X size={19} /></button>
              </div>
            ))}
            {error && <Problem message={error} />}
            <div className="flex flex-wrap gap-3">
              <button className="btn btn-primary" disabled={busy || !draft || parts.some((p) => !p.title.trim())} onClick={async () => { if (await run(() => api.put(`/api/pma/projects/${id}/report-format`, parts))) onClose(); }}>Save</button>
              <button className="btn btn-ghost" disabled={parts.length >= 40} onClick={() => setDraft([...parts, { title: "", source: "" }])}>Add heading</button>
            </div>
          </div>
        );
      }}</Load>
    </Dialog>
  );
}
