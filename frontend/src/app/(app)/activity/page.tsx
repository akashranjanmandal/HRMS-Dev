"use client";

import { useEffect, useState } from "react";
import { can } from "@/components/nav";
import { Dialog, Facts, Load, moment, Page, Problem, SearchBox, Table, words } from "@/components/ui";
import { api, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

interface Entry { id: number; at: string; who: string; action: string; summary: string; detail: Record<string, unknown> | null; ip: string }
const label = (action: string) => words(action.replace(/\./g, " "));
const text = (v: unknown) => (v === null || v === "" ? "empty" : typeof v === "object" ? JSON.stringify(v) : String(v));
const change = (v: unknown) => (v && typeof v === "object" && "old" in v && "new" in v ? `${text(v.old)} to ${text(v.new)}` : text(v));

export default function ActivityPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [older, setOlder] = useState<Entry[]>([]);
  const [open, setOpen] = useState<Entry | null>(null);
  const { busy, error, run } = useAction();
  useEffect(() => { const t = setTimeout(() => setQuery(q), 350); return () => clearTimeout(t); }, [q]);
  const params = new URLSearchParams(Object.entries({ q: query, start: from, end: to }).filter(([, v]) => v)).toString();
  useEffect(() => setOlder([]), [params]);
  const first = useData<Entry[]>(`/api/activity?${params}`);
  const last = older.at(-1) ?? first.data?.at(-1);

  return (
    <Page title="Activity log" actions={can(user!, "audit:export") && <button className="btn btn-primary" disabled={busy} onClick={() => run(() => downloadFile(`/api/activity/export?${params}`))}>Download Excel</button>}>
      {error && <Problem message={error} />}
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-3">
          <SearchBox label="Person or record" value={q} onChange={setQ} />
          <input type="date" aria-label="From" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" aria-label="To" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Load from={first} rows={8}>{(rows) => <>
          <Table rows={[...rows, ...older.filter((o) => !rows.some((r) => r.id === o.id))]} empty="Nothing was recorded." onOpen={setOpen} columns={[{ head: "What", cell: (r) => label(r.action) }, { head: "Record", cell: (r) => r.summary }, { head: "Person", cell: (r) => r.who || "System" }, { head: "When", cell: (r) => <span className="whitespace-nowrap">{moment(r.at)}</span> }]} />
          {(older.length || rows.length) % 100 === 0 && rows.length > 0 && <button className="btn btn-ghost mt-4" disabled={busy} onClick={() => run(async () => { const more = await api.get<Entry[]>(`/api/activity?${params}&before=${last!.id}`); setOlder((o) => [...o, ...more]); })}>Load older</button>}
        </>}</Load>
      </div>
      {open && <Dialog wide title={label(open.action)} onClose={() => setOpen(null)}><Facts items={[["Record", open.summary], ["Person", open.who || "System"], ["When", moment(open.at)], ["Address", open.ip], ...Object.entries(open.detail ?? {}).map(([k, v]) => [words(k), change(v)] as [string, string])]} /></Dialog>}
    </Page>
  );
}
