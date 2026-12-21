"use client";

import { useState } from "react";
import { api, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";
import { Documents } from "./Documents";
import { can } from "./nav";
import { Photo } from "./Photo";
import { day, Dialog, Facts, Field, Load, Page, Problem, RecordForm, rupees, Section, Status, Table, Tabs, words } from "./ui";

export interface Employee {
  id: number; employee_code: string; full_name: string; gender: string; date_of_birth: string | null; personal_email: string; phone: string; address: string;
  emergency_contact_name: string; emergency_contact_phone: string; educational_qualifications: string; professional_qualifications: string; date_of_joining: string | null;
  designation: string; division_id: number; division_name: string; employment_category: string; employment_history: string; reporting_officer_id: number | null;
  reporting_officer_name: string | null; contract_end_date: string | null; status: string; exit_reason: string; exit_date: string | null; user_id: number | null; photo_file_id: number | null;
}
interface Head { id: number; name: string; column: string; kind: string; is_active: boolean }
interface Payslip { id: number; month: number; year: number; gross: number; total_deductions: number; net: number; loss_of_pay_days: number }
interface Held { id: number; name: string; asset_code: string; serial_number: string; status: string }
type Bank = Record<"bank_name" | "bank_account_number" | "bank_ifsc" | "pan_number" | "aadhaar_number" | "pf_number" | "esi_number", string>;
interface Salary { id: number; [head: string]: unknown; extra: { head_id: number; amount: number }[]; effective_from: string; gross: number; total_deductions: number; net: number }

export const CATEGORIES: [string, string][] = ["regular", "project_contract", "consultant", "intern"].map((c) => [c, words(c)]);
const BANK: [keyof Bank, string][] = [["bank_name", "Bank"], ["bank_account_number", "Account number"], ["bank_ifsc", "IFSC"], ["pan_number", "PAN"], ["aadhaar_number", "Aadhaar"], ["pf_number", "PF number"], ["esi_number", "ESI number"]];

export function employeeFields(divisions: { id: number; name: string }[], people: Employee[], isNew: boolean): Field[] {
  return [
    { name: "full_name", label: "Full name", required: true }, { name: "designation", label: "Job title", required: true },
    { name: "division_id", label: "Division", type: "select", required: true, options: divisions.map((d) => [String(d.id), d.name]) },
    { name: "employment_category", label: "Type of employment", type: "select", required: true, options: CATEGORIES },
    { name: "reporting_officer_id", label: "Reports to", type: "select", options: people.map((p) => [String(p.id), p.full_name]) },
    ...(isNew ? [{ name: "date_of_joining", label: "Joining date", type: "date" } as Field] : []),
    { name: "contract_end_date", label: "Contract ends", type: "date" },
    { name: "phone", label: "Phone" }, { name: "personal_email", label: "Personal email", type: "email" },
    { name: "date_of_birth", label: "Date of birth", type: "date" }, { name: "gender", label: "Gender" },
    { name: "emergency_contact_name", label: "Emergency contact" }, { name: "emergency_contact_phone", label: "Emergency phone" },
    { name: "address", label: "Address", type: "textarea" }, { name: "educational_qualifications", label: "Education", type: "textarea" },
    { name: "professional_qualifications", label: "Professional training", type: "textarea" }, { name: "employment_history", label: "Earlier jobs", type: "textarea" },
  ];
}
export const numbers = (v: Record<string, unknown>, ...keys: string[]) => ({ ...v, ...Object.fromEntries(keys.map((k) => [k, v[k] ? Number(v[k]) : null])) });

type Tab = "details" | "documents" | "work" | "pay" | "equipment";

export function Person({ id, own, actions }: { id: number; own?: boolean; actions?: React.ReactNode }) {
  const { user } = useAuth();
  const person = useData<Employee>(`/api/employees/${id}`);
  const payroll = user!.scope === "organisation" && can(user!, "payroll:view");
  const payslips = useData<Payslip[]>(own || payroll ? `/api/payroll/employees/${id}/payslips` : null);
  const held = useData<Held[]>(own || can(user!, "asset:view") ? `/api/assets/employees/${id}` : null);
  const bank = useData<Bank>(can(user!, "employee_confidential:view") ? `/api/employees/${id}/confidential` : null);
  const salary = useData<Salary[]>(payroll ? `/api/payroll/employees/${id}/structure` : null);
  const heads = useData<Head[]>(payroll ? "/api/payroll/heads" : null);
  const [tab, setTab] = useState<Tab>("details");
  const slip = useAction();
  const canEdit = !own && user!.scope !== "own" && can(user!, "employee:edit");
  const divisions = useData<{ id: number; name: string }[]>(canEdit ? "/api/divisions" : null);
  const people = useData<Employee[]>(canEdit ? "/api/employees" : null);
  const [open, setOpen] = useState<"" | "edit" | "status" | "bank" | "salary">("");
  const close = () => setOpen("");

  if (!person.data) return <Page title={own ? "My profile" : "Employee"}><Load from={person} rows={8}>{() => null}</Load></Page>;
  const p = person.data;
  return (
    <Page title={p.full_name} note={[p.designation, p.division_name].filter(Boolean).join(", ")} actions={<>{actions}{canEdit && <><button className="btn btn-ghost" onClick={() => setOpen("status")}>Change status</button><button className="btn btn-primary" onClick={() => setOpen("edit")}>Edit details</button></>}</>}>
      <div className="grid gap-5">
        <Photo id={id} fileId={p.photo_file_id} name={p.full_name} edit={own || can(user!, "employee:edit")} />
        <Tabs label="Record" value={tab} onChange={setTab} options={([["details", "Details"], ["documents", "Documents"], ["work", "Work history"], ...(own || payroll ? [["pay", "Pay"]] : []), ...(own || can(user!, "asset:view") ? [["equipment", "Equipment"]] : [])]) as [Tab, string][]} />
      </div>
      {tab === "documents" && <Documents employeeId={id} />}
      {tab === "work" && <Work id={id} own={own} />}
      {tab === "details" && <Facts items={[
        ["Employee code", p.employee_code], ["Status", <Status key="s" value={p.status} />], ["Reports to", p.reporting_officer_name], ["Type of employment", words(p.employment_category)],
        ["Joined", day(p.date_of_joining)], ["Contract ends", p.contract_end_date ? day(p.contract_end_date) : "No end date"], ...(p.exit_date ? [["Left", `${day(p.exit_date)}. ${p.exit_reason}`] as [string, string]] : []),
        ["Phone", p.phone], ["Personal email", p.personal_email], ["Date of birth", day(p.date_of_birth)], ["Emergency contact", [p.emergency_contact_name, p.emergency_contact_phone].filter(Boolean).join(", ")],
        ["Address", p.address], ["Education", p.educational_qualifications], ["Professional training", p.professional_qualifications], ["Earlier jobs", p.employment_history],
      ]} />}
      {tab === "pay" && (own || payroll) && (
        <Section title="Payslips" actions={payroll && can(user!, "payroll:edit") && !own && <button className="btn btn-ghost" onClick={() => setOpen("salary")}>{salary.data?.length ? "Revise salary" : "Set salary"}</button>}>
          {!!salary.data?.length && <p className="pt-4">Current salary: <b>{rupees(salary.data[0].gross)}</b> a month before deductions, from {day(salary.data[0].effective_from)}.</p>}
          {slip.error && <Problem message={slip.error} />}
          <Load from={payslips} rows={2}>
            {(rows) => <Table rows={rows} empty="No payslips yet." columns={[
              { head: "Month", cell: (r) => new Date(r.year, r.month - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) }, { head: "Unpaid days", cell: (r) => r.loss_of_pay_days, end: true },
              { head: "Before deductions", cell: (r) => rupees(r.gross), end: true }, { head: "Deductions", cell: (r) => rupees(r.total_deductions), end: true }, { head: "Paid", cell: (r) => <b>{rupees(r.net)}</b>, end: true },
              { head: "", end: true, cell: (r) => <button className="btn btn-ghost" disabled={slip.busy} onClick={() => slip.run(() => downloadFile(`/api/payroll/payslips/${r.id}/pdf`))}>PDF</button> },
            ]} />}
          </Load>
        </Section>
      )}
      {tab === "equipment" && (own || can(user!, "asset:view")) && (
        <Section title={own ? "Equipment you hold" : "Equipment held"}>
          <Load from={held} rows={2}>{(rows) => <Table rows={rows} empty="No equipment issued." columns={[{ head: "Item", cell: (r) => r.name }, { head: "Code", cell: (r) => r.asset_code }, { head: "Serial number", cell: (r) => r.serial_number || "Not added" }, { head: "Status", cell: (r) => <Status value={r.status} /> }]} />}</Load>
        </Section>
      )}
      {tab === "details" && bank.data && (
        <Section title="Bank and ID" actions={can(user!, "employee_confidential:edit") && <button className="btn btn-ghost" onClick={() => setOpen("bank")}>Edit</button>}>
          <Facts items={BANK.map(([k, label]) => [label, bank.data![k]])} />
        </Section>
      )}

      {open === "edit" && divisions.data && people.data && <Dialog wide title={`Edit ${p.full_name}`} onClose={close}><RecordForm submit="Save changes" onDone={close} initial={p as unknown as Record<string, unknown>} fields={employeeFields(divisions.data, people.data.filter((x) => x.id !== p.id), false)} save={(v) => api.put(`/api/employees/${id}`, numbers(v, "division_id", "reporting_officer_id"))} /></Dialog>}
      {open === "status" && <Dialog title="Change status" onClose={close}><RecordForm submit="Save status" onDone={close} initial={{ status: p.status, exit_date: p.exit_date, exit_reason: p.exit_reason }} fields={[{ name: "status", label: "Status", type: "select", required: true, options: ["active", "on_notice", "separated"].map((s) => [s, words(s)]) }, { name: "exit_date", label: "Last working day", type: "date", hint: "Needed when someone has left." }, { name: "exit_reason", label: "Reason for leaving", wide: true }]} save={(v) => api.put(`/api/employees/${id}/status`, v)} /></Dialog>}
      {open === "bank" && <Dialog title="Bank and ID" onClose={close}><RecordForm submit="Save" onDone={close} initial={bank.data} fields={BANK.map(([name, label]) => ({ name, label }))} save={(v) => api.put(`/api/employees/${id}/confidential`, v)} /></Dialog>}
      {open === "salary" && heads.data && <Dialog title="Monthly salary" onClose={close}><RecordForm submit="Save salary" onDone={close}
        initial={salary.data?.[0] && { ...salary.data[0], effective_from: "", ...Object.fromEntries((salary.data[0].extra ?? []).map((x) => [`x${x.head_id}`, x.amount])) }}
        fields={[
          { name: "effective_from", label: "Starts from", type: "date", required: true },
          ...heads.data.filter((h) => h.is_active || h.column === "basic").map((h) => ({ name: h.column || `x${h.id}`, label: h.kind === "deduction" ? `${h.name}, taken off` : h.name, type: "number" as const, min: 0, required: h.column === "basic" })),
          { name: "bank_account_number", label: "Account number" }, { name: "bank_ifsc", label: "IFSC" },
        ]}
        save={(v) => api.post(`/api/payroll/employees/${id}/structure`, { ...Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== null && !/^x\d+$/.test(k))), extra: Object.entries(v).filter(([k, x]) => x && /^x\d+$/.test(k)).map(([k, amount]) => ({ head_id: Number(k.slice(1)), amount })) })} /></Dialog>}
    </Page>
  );
}

interface Change { id: number; day: string; kind: string; old: string; new: string }
interface Assignment { id: number; project_id: number; project: string; role: string; share_percent: number; start_date: string; end_date: string | null }
const KIND: Record<string, string> = { joined: "Joined", job: "Job title", manager: "Reports to", employment: "Employment", contract: "Contract end", project: "Project", division: "Division", status: "Status" };
const shown = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? day(v) : /^[a-z_]+$/.test(v) ? words(v) : v || "None");

function Work({ id, own }: { id: number; own?: boolean }) {
  const { user } = useAuth();
  const history = useData<Change[]>(`/api/employees/${id}/history`);
  const projects = useData<Assignment[]>(`/api/employees/${id}/projects`);
  const edit = !own && user!.scope !== "own" && can(user!, "employee:edit") && can(user!, "organisation:view");
  const all = useData<{ id: number; name: string }[]>(edit ? "/api/projects" : null);
  const [open, setOpen] = useState<Assignment | "new" | null>(null);
  const row = open === "new" ? null : open;
  const url = row ? `/api/employees/projects/${row.id}` : `/api/employees/${id}/projects`;
  return (
    <>
      <Section title="Projects" actions={edit && <button className="btn btn-ghost" onClick={() => setOpen("new")}>Add to a project</button>}>
        <Load from={projects} rows={2}>{(rows) => <Table rows={rows} empty="Not on any project." onOpen={edit ? setOpen : undefined} columns={[{ head: "Project", cell: (r) => r.project }, { head: "Role", cell: (r) => r.role || "Not added" }, { head: "Share of time", cell: (r) => `${r.share_percent}%`, end: true }, { head: "From", cell: (r) => day(r.start_date) }, { head: "To", cell: (r) => (r.end_date ? day(r.end_date) : "Now") }]} />}</Load>
      </Section>
      <Section title="Job history">
        <Load from={history} rows={3}>{(rows) => <Table rows={rows} empty="Nothing recorded yet." columns={[{ head: "Date", cell: (r) => day(r.day) }, { head: "Change", cell: (r) => KIND[r.kind] ?? words(r.kind) }, { head: "Before", cell: (r) => shown(r.old) }, { head: "After", cell: (r) => shown(r.new) }]} />}</Load>
      </Section>
      {open && all.data && <Dialog title={row ? row.project : "Add to a project"} onClose={() => setOpen(null)}><RecordForm submit="Save" onDone={() => setOpen(null)} initial={row ? { ...row } : { share_percent: 100 }} fields={[
        ...(row ? [] : [{ name: "project_id", label: "Project", type: "select" as const, required: true, options: all.data.map((p) => [String(p.id), p.name] as [string, string]) }]), { name: "role", label: "Role" },
        { name: "share_percent", label: "Share of time, %", type: "number", min: 1, max: 100, required: true }, { name: "start_date", label: "From", type: "date", required: true }, { name: "end_date", label: "To", type: "date" },
      ]} save={(v) => { const body = { ...v, project_id: row?.project_id ?? Number(v.project_id) }; return row ? api.put(url, body) : api.post(url, body); }} /></Dialog>}
    </>
  );
}
