"use client";

import { useState } from "react";
import { can } from "@/components/nav";
import { Dialog, Figures, Load, Page, Pick, plural, Problem, RecordForm, rupees, SearchBox, Status, Table, words } from "@/components/ui";
import { api, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

interface Run { id: number; month: number; year: number; status: string; payslip_count: number; total_net: number }
interface Slip { id: number; employee_name: string; division_name: string | null; loss_of_pay_days: number; gross: number; total_deductions: number; net: number }
const month = (r: { month: number; year: number }) => new Date(r.year, r.month - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

export default function PayrollPage() {
  const { user } = useAuth();
  const runs = useData<Run[]>("/api/payroll");
  const [picked, setPicked] = useState("");
  const id = picked || String(runs.data?.[0]?.id ?? "");
  const detail = useData<Run & { payslips: Slip[] }>(id ? `/api/payroll/${id}` : null);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const last = new Date(new Date().setDate(0)); // the month that just ended

  return (
    <Page title="Payroll" actions={<>
      {!!runs.data?.length && <Pick label="Month" value={id} onChange={setPicked} options={runs.data.map((r) => [String(r.id), `${month(r)}, ${words(r.status).toLowerCase()}`])} />}
      {can(user!, "payroll:create") && <button className="btn btn-primary" onClick={() => setAdding(true)}>Run payroll</button>}
    </>}>
      {error && <Problem message={error} />}
      {runs.data?.length === 0 ? <p>No payroll has been run yet.</p> : (
        <Load from={runs.data ? detail : { ...detail, loading: runs.loading, error: runs.error, reload: runs.reload }} rows={8}>
          {(r) => (
            <div className="grid gap-8">
              <Figures items={[["Month", month(r)], ["Status", words(r.status)], ["Payslips", r.payslip_count], ["To pay", rupees(r.total_net)]]} />
              <div className="flex flex-wrap gap-3">
                <SearchBox label="Find a person" value={q} onChange={setQ} />
                {can(user!, "payroll:approve") && r.status === "draft" && <button className="btn btn-primary" onClick={() => setSure(true)}>Make final</button>}
                {can(user!, "payroll:export") && <><button className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/payroll/${r.id}/export/bank-file`))}>Download bank file</button><button className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/payroll/${r.id}/export/payroll-report`))}>Download report</button></>}
              </div>
              <Table rows={r.payslips.filter((p) => `${p.employee_name} ${p.division_name}`.toLowerCase().includes(q.toLowerCase()))} empty="No payslip matches." columns={[
                { head: "Person", cell: (p) => <b className="font-semibold">{p.employee_name}</b> }, { head: "Division", cell: (p) => p.division_name ?? "None" }, { head: "Unpaid days", cell: (p) => p.loss_of_pay_days, end: true }, { head: "Before deductions", cell: (p) => rupees(p.gross), end: true }, { head: "Deductions", cell: (p) => rupees(p.total_deductions), end: true }, { head: "To pay", cell: (p) => <b>{rupees(p.net)}</b>, end: true },
              ]} />
              {sure && <Dialog title={`Make ${month(r)} final`} onClose={() => setSure(false)}><div className="grid gap-5"><p>{plural(r.payslip_count, "payslip")} worth {rupees(r.total_net)} will be locked. This can&rsquo;t be undone.</p>{error && <Problem message={error} />}<div><button className="btn btn-primary" disabled={busy} onClick={async () => { if (await run(() => api.post(`/api/payroll/${r.id}/finalise`))) setSure(false); }}>{busy ? "Saving" : "Make final"}</button></div></div></Dialog>}
            </div>
          )}
        </Load>
      )}
      {adding && <Dialog title="Run payroll" onClose={() => setAdding(false)}><RecordForm submit="Create payslips" onDone={() => setAdding(false)} initial={{ month: last.getMonth() + 1, year: last.getFullYear() }} fields={[
        { name: "month", label: "Month", type: "select", required: true, options: Array.from({ length: 12 }, (_, i) => [String(i + 1), new Date(2026, i).toLocaleDateString("en-IN", { month: "long" })]) }, { name: "year", label: "Year", type: "number", min: 2020, max: 2100, required: true, hint: "Days without attendance or leave are unpaid, including weekends." },
      ]} save={async (v) => { const made = await api.post<Run>("/api/payroll", { month: Number(v.month), year: v.year }); setPicked(String(made.id)); }} /></Dialog>}
    </Page>
  );
}
