"use client";

import { useState } from "react";
import { day, Load, Page, Pick, Problem, rupees, Table, words } from "@/components/ui";
import { downloadFile } from "@/lib/api";
import { useAction, useData } from "@/lib/data";

type Row = Record<string, string | number | null>;
interface Report { key: string; title: string; needs: string[]; columns: Record<string, string>; can_export: boolean }
const NOW = new Date();
const MONEY = ["value", "net", "gross", "total_net"];
const show = (k: string, v: Row[string]) => (v === null || v === "" ? "None" : /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? day(String(v)) : MONEY.includes(k) ? rupees(Number(v)) : k === "status" || k === "change" ? words(String(v)) : v);

export default function ReportsPage() {
  const reports = useData<Report[]>("/api/reports");
  const [picked, setPicked] = useState("");
  const [month, setMonth] = useState(`${NOW.getFullYear()}-${String(NOW.getMonth() + 1).padStart(2, "0")}`);
  const [year, setYear] = useState(String(NOW.getFullYear()));
  const [from, setFrom] = useState(`${NOW.getFullYear()}-01-01`);
  const [to, setTo] = useState(NOW.toLocaleDateString("en-CA"));
  const [runId, setRunId] = useState("");
  const { busy, error, run } = useAction();
  const report = reports.data?.find((r) => r.key === picked) ?? reports.data?.[0];
  const needs = (n: string) => !!report?.needs.includes(n);
  const runs = useData<{ id: number; month: number; year: number }[]>(needs("run_id") ? "/api/payroll" : null);
  const pay = runId || String(runs.data?.[0]?.id ?? "");
  const query = new URLSearchParams([
    ...(needs("month") ? [["year", month.slice(0, 4)], ["month", String(Number(month.slice(5)))]] : needs("year") ? [["year", year]] : []),
    ...(needs("start") ? [["start", from], ["end", to]] : []), ...(needs("run_id") ? [["run_id", pay]] : []),
  ]).toString();
  const rows = useData<Row[]>(report && (!needs("run_id") || pay) ? `/api/reports/${report.key}/preview?${query}` : null);
  const save = (format: string) => run(() => downloadFile(`/api/reports/${report!.key}/export?${query}&format=${format}`));

  return (
    <Page title="Reports" actions={report?.can_export && ([["xlsx", "Excel"], ["pdf", "PDF"], ["docx", "Word"]] as const).map(([f, name]) => <button key={f} className={`btn ${f === "xlsx" ? "btn-primary" : "btn-ghost"}`} disabled={busy || !rows.data?.length} onClick={() => save(f)}>{name}</button>)}>
      {error && <Problem message={error} />}
      <Load from={reports} rows={1}>{(all) => (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-3">
            <Pick label="Report" value={report?.key ?? ""} onChange={setPicked} options={all.map((r) => [r.key, r.title])} />
            {needs("month") && <input type="month" aria-label="Month" className="input w-auto" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />}
            {needs("year") && !needs("month") && <Pick label="Year" value={year} onChange={setYear} options={[0, 1, 2, 3].map((n) => [String(NOW.getFullYear() - n), String(NOW.getFullYear() - n)])} />}
            {needs("start") && <><input type="date" aria-label="From" className="input w-auto" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /><input type="date" aria-label="To" className="input w-auto" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></>}
            {needs("run_id") && runs.data && (runs.data.length ? <Pick label="Payroll" value={pay} onChange={setRunId} options={runs.data.map((r) => [String(r.id), new Date(r.year, r.month - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" })])} /> : <p className="self-center">No payroll has been run yet.</p>)}
          </div>
          {report && <Load from={rows}>{(data) => <Table rows={data.map((r, id) => ({ ...r, id }))} empty="Nothing to report for this choice." columns={Object.entries(report.columns).map(([k, head]) => ({ head, end: typeof data[0]?.[k] === "number", cell: (r: Row) => show(k, r[k]) }))} />}</Load>}
        </div>
      )}</Load>
    </Page>
  );
}
