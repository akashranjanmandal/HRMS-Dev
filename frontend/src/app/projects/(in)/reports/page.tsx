"use client";

import { useState } from "react";
import { day, Load, Page, Pick, Problem, Section, Table } from "@/components/ui";
import { downloadFile } from "@/lib/api";
import { useAction, useData } from "@/lib/data";
import { iso } from "@/lib/projects";

type Cell = string | number | null;
const show = (v: Cell) => (v === null ? "" : typeof v === "number" ? (Math.round(v * 100) / 100).toLocaleString("en-IN") : /^\d{4}-\d{2}-\d{2}(T|$)/.test(v) ? day(v) : v);

export default function ReportsPage() {
  const list = useData<{ key: string; name: string; dates: boolean }[]>("/api/pma/downloads");
  const now = new Date();
  const [chosen, setChosen] = useState("");
  const [start, setStart] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [end, setEnd] = useState(iso(now));
  const report = list.data?.find((r) => r.key === chosen) ?? list.data?.[0];
  const query = report?.dates ? `start=${start}&end=${end}` : "";
  const table = useData<{ columns: string[]; rows: Cell[][]; total: number }>(report && start && end ? `/api/pma/downloads/${report.key}?${query}` : null);
  const { busy, error, run } = useAction();
  return (
    <Page title="Reports">
      <Load from={list}>{(all) => report ? (
        <div className="grid gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <Pick label="Report" value={report.key} onChange={setChosen} options={all.map((r) => [r.key, r.name])} />
            {report.dates && <><input type="date" className="input w-auto" aria-label="From" value={start} max={end} onChange={(e) => setStart(e.target.value)} /><input type="date" className="input w-auto" aria-label="To" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></>}
          </div>
          {error && <Problem message={error} />}
          <Section title={report.name} actions={[["xlsx", "Excel"], ["pdf", "PDF"], ["docx", "Word"]].map(([k, name]) => <button key={k} className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/pma/downloads/${report.key}/file?format=${k}&${query}`))}>{name}</button>)}>
            <Load from={table}>{(t) => <>
              <Table<{ id: number; cells: Cell[] }> rows={t.rows.map((cells, id) => ({ id, cells }))} empty="Nothing to show." columns={t.columns.map((head, i) => ({ head, end: typeof t.rows[0]?.[i] === "number", cell: (r) => show(r.cells[i]) }))} />
              {t.total > t.rows.length && <p className="pt-3 text-sm">Showing {t.rows.length} of {t.total}. Download for all.</p>}
            </>}</Load>
          </Section>
        </div>
      ) : <p>No reports.</p>}</Load>
    </Page>
  );
}
