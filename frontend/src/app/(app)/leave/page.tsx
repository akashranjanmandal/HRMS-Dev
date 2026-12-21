"use client";

import { useState } from "react";
import { can } from "@/components/nav";
import { day, Dialog, Figures, Load, Page, Pick, plural, Problem, RecordForm, SearchBox, Section, Status, Table, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

interface Kind { id: number; name: string }
interface Balance { leave_type_id: number; leave_type_name: string; available_days: number; carried_days: number }
interface Leave { id: number; employee_id: number; employee_name: string; leave_type_name: string; start_date: string; end_date: string; days: number; reason: string; status: string }
const dates = (r: Leave) => (r.start_date === r.end_date ? day(r.start_date) : `${day(r.start_date)} to ${day(r.end_date)}`);

export default function LeavePage() {
  const { user } = useAuth();
  const mineToo = !!user!.employee_id;
  const team = user!.scope !== "own" && can(user!, "leave:approve");
  const balances = useData<Balance[]>(mineToo ? "/api/leave/balances" : null);
  const mine = useData<Leave[]>(mineToo ? "/api/leave/mine" : null);
  const everyone = useData<Leave[]>(team ? "/api/leave" : null);
  const kinds = useData<Kind[]>("/api/leave/types");
  const [applying, setApplying] = useState(false);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const cancel = useAction();

  return (
    <Page title="Leave" actions={mineToo && can(user!, "leave:create") && <button className="btn btn-primary" onClick={() => setApplying(true)}>Apply for leave</button>}>
      {mineToo && <Load from={balances} rows={1}>{(b) => <Figures items={b.map((x) => [x.carried_days ? `${x.leave_type_name}, ${x.carried_days} carried over` : x.leave_type_name, `${plural(x.available_days, "day")} left`])} />}</Load>}
      {mineToo && (
        <Section title="Your leave">
          {cancel.error && <div className="mt-3"><Problem message={cancel.error} /></div>}
          <Load from={mine} rows={3}>{(rows) => <Table rows={rows} empty="You haven't applied for any leave." columns={[
            { head: "Dates", cell: dates }, { head: "Type", cell: (r) => r.leave_type_name }, { head: "Days", cell: (r) => r.days, end: true }, { head: "Status", cell: (r) => <Status value={r.status} /> },
            { head: "", end: true, cell: (r) => r.status === "pending" && <button className="btn btn-ghost" disabled={cancel.busy} onClick={() => cancel.run(() => api.post(`/api/leave/${r.id}/cancel`))}>Cancel request</button> },
          ]} />}</Load>
        </Section>
      )}
      {team && (
        <Section title="Team leave" actions={<><SearchBox label="Find a person" value={q} onChange={setQ} /><Pick label="Status" value={status} onChange={setStatus} options={[["", "Any status"], ...["pending", "approved", "rejected", "returned", "cancelled"].map((s) => [s, words(s)] as [string, string])]} /></>}>
          <Load from={everyone}>{(rows) => <Table rows={rows.filter((r) => (!status || r.status === status) && r.employee_name.toLowerCase().includes(q.toLowerCase()))} empty="No leave to show." columns={[
            { head: "Person", cell: (r) => <b className="font-semibold">{r.employee_name}</b> }, { head: "Dates", cell: dates }, { head: "Type", cell: (r) => r.leave_type_name }, { head: "Days", cell: (r) => r.days, end: true }, { head: "Reason", cell: (r) => r.reason || "None given" }, { head: "Status", cell: (r) => <Status value={r.status} /> },
          ]} />}</Load>
        </Section>
      )}
      {applying && <Dialog title="Apply for leave" onClose={() => setApplying(false)}><RecordForm submit="Send request" onDone={() => setApplying(false)} fields={[
        { name: "leave_type_id", label: "Type of leave", type: "select", required: true, wide: true, options: (kinds.data ?? []).map((k) => [String(k.id), k.name]) },
        { name: "start_date", label: "First day", type: "date", required: true }, { name: "end_date", label: "Last day", type: "date", required: true }, { name: "reason", label: "Reason", type: "textarea" },
      ]} save={(v) => api.post("/api/leave", { ...v, leave_type_id: Number(v.leave_type_id) })} /></Dialog>}
    </Page>
  );
}
