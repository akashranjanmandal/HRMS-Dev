"use client";

import { useState } from "react";
import { can } from "@/components/nav";
import { day, Load, Page, Pick, Problem, Table, words } from "@/components/ui";
import { downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

type Row = Record<string, string | number | null>;
const NOW = new Date();
const HEAD: Record<string, string> = { employee_code: "Code", employee_name: "Person", active_employees: "People", present_days: "Days present", absent_days: "Days absent", start_date: "From", end_date: "To", contract_end_date: "Contract ends", exit_date: "Last day", exit_reason: "Reason", count: "How many" };
const REPORTS: [string, string, "" | "month" | "year" | "range"][] = [["employee-strength", "People in each division", ""], ["attendance-summary", "Attendance for a month", "month"], ["leave-register", "Approved leave in a year", "year"], ["contracts-expiring", "Contracts ending within 30 days", ""], ["separations", "People who left", "range"], ["asset-register", "Assets by status", ""]];

export default function ReportsPage() {
  const { user } = useAuth();
  const [key, setKey] = useState(REPORTS[0][0]);
  const [month, setMonth] = useState(`${NOW.getFullYear()}-${String(NOW.getMonth() + 1).padStart(2, "0")}`);
  const [year, setYear] = useState(String(NOW.getFullYear()));
  const [from, setFrom] = useState(`${NOW.getFullYear()}-01-01`);
  const [to, setTo] = useState(NOW.toLocaleDateString("en-CA"));
  const { busy, error, run } = useAction();
  const kind = REPORTS.find((r) => r[0] === key)![2];
  const query = kind === "month" ? `?year=${month.slice(0, 4)}&month=${Number(month.slice(5))}` : kind === "year" ? `?year=${year}` : kind === "range" ? `?start=${from}&end=${to}` : "";
  const report = useData<Row[]>(`/api/reports/${key}/preview${query}`);
  const show = (k: string, v: Row[string]) => (v === null || v === "" ? "None" : k.endsWith("_date") ? day(String(v)) : k === "status" ? words(String(v)) : v);

  return (
    <Page title="Reports" actions={can(user!, "report:export") && <button className="btn btn-primary" disabled={busy || !report.data?.length} onClick={() => run(() => downloadFile(`/api/reports/${key}/export${query}`))}>{busy ? "Preparing" : "Download Excel"}</button>}>
      {error && <Problem message={error} />}
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-3">
          <Pick label="Report" value={key} onChange={setKey} options={REPORTS.map(([k, name]) => [k, name])} />
          {kind === "month" && <input type="month" aria-label="Month" className="input w-auto" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />}
          {kind === "year" && <Pick label="Year" value={year} onChange={setYear} options={[0, 1, 2, 3].map((n) => [String(NOW.getFullYear() - n), String(NOW.getFullYear() - n)])} />}
          {kind === "range" && <><input type="date" aria-label="From" className="input w-auto" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /><input type="date" aria-label="To" className="input w-auto" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></>}
        </div>
        <Load from={report}>{(rows) => <Table rows={rows.map((r, id) => ({ ...r, id }))} empty="Nothing to report for this choice." columns={Object.keys(rows[0] ?? {}).map((k) => ({ head: HEAD[k] ?? words(k), end: typeof rows[0][k] === "number", cell: (r: Row) => show(k, r[k]) }))} />}</Load>
      </div>
    </Page>
  );
}
