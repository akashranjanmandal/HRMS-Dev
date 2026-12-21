"use client";

import { useState } from "react";
import { Employee } from "@/components/Person";
import { day, Dialog, Load, Problem, RecordForm, SearchBox, Section, Status, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";
import type { Role } from "./Roles";

interface Login { id: number; full_name: string | null; email: string; role_code: string; role_name: string; division_id: number | null; is_active: boolean; last_login_at: string | null }

export function People() {
  const { user } = useAuth();
  const logins = useData<Login[]>("/api/users");
  const roles = useData<Role[]>("/api/roles");
  const people = useData<Employee[]>("/api/employees");
  const divisions = useData<{ id: number; name: string }[]>("/api/divisions");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Login | null>(null);
  const [adding, setAdding] = useState(false);
  const [password, setPassword] = useState<{ email: string; value: string } | null>(null);
  const { busy, error, run } = useAction();
  const roleOptions = (roles.data ?? []).map((r) => [r.code, r.name] as [string, string]);
  const divisionOptions = (divisions.data ?? []).map((d) => [String(d.id), d.name] as [string, string]);
  const access = [
    { name: "role_code", label: "Role", type: "select" as const, required: true, options: roleOptions },
    { name: "division_id", label: "Division", type: "select" as const, options: divisionOptions, hint: "Needed when the role covers one division." },
  ];

  return (
    <Section title="Who can sign in" actions={<><SearchBox label="Name, email or role" value={q} onChange={setQ} /><button className="btn btn-primary" disabled={!roles.data || !people.data} onClick={() => setAdding(true)}>Add login</button></>}>
      <Load from={logins}>{(rows) => <Table onOpen={setOpen} empty="No login matches." rows={rows.filter((r) => `${r.full_name} ${r.email} ${r.role_name}`.toLowerCase().includes(q.toLowerCase()))} columns={[
        { head: "Person", cell: (r) => r.full_name ?? "No employee record" }, { head: "Email", cell: (r) => r.email }, { head: "Role", cell: (r) => r.role_name }, { head: "Last sign-in", cell: (r) => (r.last_login_at ? day(r.last_login_at) : "Never") }, { head: "Login", cell: (r) => (r.is_active ? <Status value="active" /> : "Turned off") },
      ]} />}</Load>
      {open && (
        <Dialog title={open.full_name ?? open.email} onClose={() => setOpen(null)}>
          <div className="grid gap-6">
            {open.id === user!.id ? <p>This is you. Another administrator has to change your role.</p> : <RecordForm submit="Save role" onDone={() => setOpen(null)} initial={{ role_code: open.role_code, division_id: open.division_id }} fields={access} save={(v) => api.put(`/api/users/${open.id}`, { role_code: v.role_code, division_id: v.division_id ? Number(v.division_id) : null })} />}
            {error && <Problem message={error} />}
            {open.id !== user!.id && (
              <div className="flex flex-wrap gap-3 pt-5" style={{ borderTop: "1px solid var(--color-line)" }}>
                <button className="btn btn-ghost" disabled={busy} onClick={() => run(async () => { const r = await api.post<{ temporary_password: string }>(`/api/users/${open.id}/reset-password`); setPassword({ email: open.email, value: r.temporary_password }); setOpen(null); })}>Reset password</button>
                <button className="btn btn-ghost" disabled={busy} onClick={async () => { if (await run(() => api.put(`/api/users/${open.id}/active`, { is_active: !open.is_active }))) setOpen(null); }}>{open.is_active ? "Turn login off" : "Turn login on"}</button>
              </div>
            )}
          </div>
        </Dialog>
      )}
      {adding && <Dialog title="Add login" onClose={() => setAdding(false)}><RecordForm submit="Create login" onDone={() => setAdding(false)} fields={[
        { name: "employee_id", label: "Employee", type: "select", wide: true, options: (people.data ?? []).filter((p) => !p.user_id && p.status !== "separated").map((p) => [String(p.id), `${p.full_name}, ${p.designation}`]) },
        { name: "email", label: "Work email", type: "email", required: true, wide: true }, ...access,
      ]} save={async (v) => { const r = await api.post<{ temporary_password: string }>("/api/users", { email: v.email, role_code: v.role_code, division_id: v.division_id ? Number(v.division_id) : null, employee_id: v.employee_id ? Number(v.employee_id) : null }); setPassword({ email: String(v.email), value: r.temporary_password }); }} /></Dialog>}
      {password && <Dialog title="Temporary password" onClose={() => setPassword(null)}><div className="grid gap-4"><p>For {password.email}. Shown only once.</p><p className="text-2xl font-semibold tracking-wide select-all" style={{ fontFamily: "var(--font-mono)" }}>{password.value}</p><div><button className="btn btn-primary" onClick={() => navigator.clipboard.writeText(password.value)}>Copy</button></div></div></Dialog>}
    </Section>
  );
}
