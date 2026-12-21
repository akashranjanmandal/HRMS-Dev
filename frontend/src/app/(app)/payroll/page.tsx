"use client";

import { useState } from "react";
import { can } from "@/components/nav";
import { Dialog, Figures, Load, Page, Pick, plural, Problem, RecordForm, rupees, SearchBox, Status, Table, words } from "@/components/ui";
import { api, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

interface Run { id: number; month: number; year: number; status: string; payslip_count: number; total_net: number }
interface Slip { id: number; employee_name: string; division_name: string | null; loss_of_pay_days: number; gross: number; total_deductions: number; net: number; lines: { name: string; kind: string; amount: number }[] | null }
const month = (r: { month: number; year: number }) => new Date(r.year, r.month - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

export default function PayrollPage() {
  const { user } = useAuth();
  const runs = useData<Run[]>("/api/payroll");
  const [picked, setPicked] = useState("");
  const id = picked || String(runs.data?.[0]?.id ?? "");
  const detail = useData<Run & { payslips: Slip[] }>(id ? `/api/payroll/${id}` : null);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [heads, setHeads] = useState(false);
  const [slip, setSlip] = useState<Slip | null>(null);
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const last = new Date(new Date().setDate(0)); // the month that just ended

  return (
    <Page title="Payroll" actions={<>
      {!!runs.data?.length && <Pick label="Month" value={id} onChange={setPicked} options={runs.data.map((r) => [String(r.id), `${month(r)}, ${words(r.status).toLowerCase()}`])} />}
      {can(user!, "payroll:edit") && <button className="btn btn-ghost" onClick={() => setHeads(true)}>Salary heads</button>}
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
                {can(user!, "payroll:create") && r.status === "draft" && <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => api.post(`/api/payroll/${r.id}/recalculate`))}>{busy ? "Working" : "Recalculate"}</button>}
                {can(user!, "payroll:export") && <><button className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/payroll/${r.id}/export/bank-file`))}>Download bank file</button><button className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/payroll/${r.id}/export/payroll-report`))}>Download report</button><button className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/payroll/${r.id}/export/accounting`))}>Download for accounting</button></>}
              </div>
              <Table rows={r.payslips.filter((p) => `${p.employee_name} ${p.division_name}`.toLowerCase().includes(q.toLowerCase()))} empty="No payslip matches." onOpen={setSlip} columns={[
                { head: "Person", cell: (p) => p.employee_name }, { head: "Division", cell: (p) => p.division_name ?? "None" }, { head: "Unpaid days", cell: (p) => p.loss_of_pay_days, end: true }, { head: "Before deductions", cell: (p) => rupees(p.gross), end: true }, { head: "Deductions", cell: (p) => rupees(p.total_deductions), end: true }, { head: "To pay", cell: (p) => <b>{rupees(p.net)}</b>, end: true },
              ]} />
              {sure && <Dialog title={`Make ${month(r)} final`} onClose={() => setSure(false)}><div className="grid gap-5"><p>{plural(r.payslip_count, "payslip")} worth {rupees(r.total_net)} will be locked. This can&rsquo;t be undone.</p>{error && <Problem message={error} />}<div><button className="btn btn-primary" disabled={busy} onClick={async () => { if (await run(() => api.post(`/api/payroll/${r.id}/finalise`))) setSure(false); }}>{busy ? "Saving" : "Make final"}</button></div></div></Dialog>}
            </div>
          )}
        </Load>
      )}
      {heads && <SalaryHeads onClose={() => setHeads(false)} />}
      {slip && (
        <Dialog title={slip.employee_name} onClose={() => setSlip(null)}>
          <div className="grid gap-5">
            <Table empty="No details were kept for this payslip." rows={(slip.lines ?? []).map((l, id) => ({ ...l, id }))} columns={[{ head: "Head", cell: (l) => l.name }, { head: "Kind", cell: (l) => words(l.kind) }, { head: "Amount", cell: (l) => rupees(l.amount), end: true }]} />
            <p>To pay <b>{rupees(slip.net)}</b>, with {plural(slip.loss_of_pay_days, "unpaid day")}.</p>
            {error && <Problem message={error} />}
            <div><button className="btn btn-primary" disabled={busy} onClick={() => run(() => downloadFile(`/api/payroll/payslips/${slip.id}/pdf`))}>Download PDF</button></div>
          </div>
        </Dialog>
      )}
      {adding && <Dialog title="Run payroll" onClose={() => setAdding(false)}><RecordForm submit="Create payslips" onDone={() => setAdding(false)} initial={{ month: last.getMonth() + 1, year: last.getFullYear() }} fields={[
        { name: "month", label: "Month", type: "select", required: true, options: Array.from({ length: 12 }, (_, i) => [String(i + 1), new Date(2026, i).toLocaleDateString("en-IN", { month: "long" })]) }, { name: "year", label: "Year", type: "number", min: 2020, max: 2100, required: true },
      ]} save={async (v) => { const made = await api.post<Run>("/api/payroll", { month: Number(v.month), year: v.year }); setPicked(String(made.id)); }} /></Dialog>}
    </Page>
  );
}

interface Head { id: number; name: string; kind: string; ledger: string; column: string; is_active: boolean }
function SalaryHeads({ onClose }: { onClose: () => void }) {
  const heads = useData<Head[]>("/api/payroll/heads");
  const [open, setOpen] = useState<Head | "new" | null>(null);
  const row = open === "new" ? null : open;
  return (
    <Dialog wide title="Salary heads" onClose={onClose}>
      {open ? (
        <div className="grid gap-5">
          <RecordForm submit="Save" onDone={() => setOpen(null)} initial={row ? { ...row } : { kind: "earning", is_active: true }} fields={[
            { name: "name", label: "Name", required: true }, ...(row ? [] : [{ name: "kind", label: "Kind", type: "select" as const, required: true, options: [["earning", "Earning"], ["deduction", "Deduction"]] as [string, string][] }]),
            { name: "ledger", label: "Account in your books" }, { name: "is_active", label: "Offer it when setting a salary", type: "checkbox", wide: true },
          ]} save={(v) => (row ? api.put(`/api/payroll/heads/${row.id}`, { ...v, kind: row.kind }) : api.post("/api/payroll/heads", v))} />
          <button className="font-semibold underline justify-self-start" onClick={() => setOpen(null)}>Back</button>
        </div>
      ) : (
        <div className="grid gap-4">
          <Load from={heads}>{(rows) => <Table rows={rows} empty="No heads yet." onOpen={setOpen} columns={[{ head: "Name", cell: (h) => h.name }, { head: "Kind", cell: (h) => words(h.kind) }, { head: "Account", cell: (h) => h.ledger || h.name }, { head: "In use", cell: (h) => (h.is_active ? "Yes" : "No") }]} />}</Load>
          <div><button className="btn btn-primary" onClick={() => setOpen("new")}>Add head</button></div>
        </div>
      )}
    </Dialog>
  );
}
