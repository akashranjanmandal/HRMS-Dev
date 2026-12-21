"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";
import { can } from "./nav";
import { day, Dialog, Facts, Field, Load, Page, RecordForm, rupees, Section, Status, Table, words } from "./ui";

export interface Employee {
  id: number; employee_code: string; full_name: string; gender: string; date_of_birth: string | null; personal_email: string; phone: string; address: string;
  emergency_contact_name: string; emergency_contact_phone: string; educational_qualifications: string; professional_qualifications: string; date_of_joining: string | null;
  designation: string; division_id: number; division_name: string; employment_category: string; employment_history: string; reporting_officer_id: number | null;
  reporting_officer_name: string | null; contract_end_date: string | null; status: string; exit_reason: string; exit_date: string | null; user_id: number | null;
}
interface Payslip { id: number; month: number; year: number; gross: number; total_deductions: number; net: number; loss_of_pay_days: number }
interface Held { id: number; name: string; asset_code: string; serial_number: string; status: string }
type Bank = Record<"bank_name" | "bank_account_number" | "bank_ifsc" | "pan_number" | "aadhaar_number" | "pf_number" | "esi_number", string>;
interface Salary { id: number; effective_from: string; gross: number; total_deductions: number; net: number }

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

export function Person({ id, own, actions }: { id: number; own?: boolean; actions?: React.ReactNode }) {
  const { user } = useAuth();
  const person = useData<Employee>(`/api/employees/${id}`);
  const payroll = user!.scope === "organisation" && can(user!, "payroll:view");
  const payslips = useData<Payslip[]>(own || payroll ? `/api/payroll/employees/${id}/payslips` : null);
  const held = useData<Held[]>(own || can(user!, "asset:view") ? `/api/assets/employees/${id}` : null);
  const bank = useData<Bank>(can(user!, "employee_confidential:view") ? `/api/employees/${id}/confidential` : null);
  const salary = useData<Salary[]>(payroll ? `/api/payroll/employees/${id}/structure` : null);
  const canEdit = !own && user!.scope !== "own" && can(user!, "employee:edit");
  const divisions = useData<{ id: number; name: string }[]>(canEdit ? "/api/divisions" : null);
  const people = useData<Employee[]>(canEdit ? "/api/employees" : null);
  const [open, setOpen] = useState<"" | "edit" | "status" | "bank" | "salary">("");
  const close = () => setOpen("");

  if (!person.data) return <Page title={own ? "My profile" : "Employee"}><Load from={person} rows={8}>{() => null}</Load></Page>;
  const p = person.data;
  return (
    <Page title={p.full_name} note={[p.designation, p.division_name].filter(Boolean).join(", ")} actions={<>{actions}{canEdit && <><button className="btn btn-ghost" onClick={() => setOpen("status")}>Change status</button><button className="btn btn-primary" onClick={() => setOpen("edit")}>Edit details</button></>}</>}>
      <Facts items={[
        ["Employee code", p.employee_code], ["Status", <Status key="s" value={p.status} />], ["Reports to", p.reporting_officer_name], ["Type of employment", words(p.employment_category)],
        ["Joined", day(p.date_of_joining)], ["Contract ends", p.contract_end_date ? day(p.contract_end_date) : "No end date"], ...(p.exit_date ? [["Left", `${day(p.exit_date)}. ${p.exit_reason}`] as [string, string]] : []),
        ["Phone", p.phone], ["Personal email", p.personal_email], ["Date of birth", day(p.date_of_birth)], ["Emergency contact", [p.emergency_contact_name, p.emergency_contact_phone].filter(Boolean).join(", ")],
        ["Address", p.address], ["Education", p.educational_qualifications], ["Professional training", p.professional_qualifications], ["Earlier jobs", p.employment_history],
      ]} />
      {(own || payroll) && (
        <Section title="Payslips" actions={payroll && can(user!, "payroll:edit") && !own && <button className="btn btn-ghost" onClick={() => setOpen("salary")}>{salary.data?.length ? "Revise salary" : "Set salary"}</button>}>
          {!!salary.data?.length && <p className="pt-4">Current salary: <b>{rupees(salary.data[0].gross)}</b> a month before deductions, from {day(salary.data[0].effective_from)}.</p>}
          <Load from={payslips} rows={2}>
            {(rows) => <Table rows={rows} empty="No payslips yet." columns={[
              { head: "Month", cell: (r) => new Date(r.year, r.month - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) }, { head: "Unpaid days", cell: (r) => r.loss_of_pay_days, end: true },
              { head: "Before deductions", cell: (r) => rupees(r.gross), end: true }, { head: "Deductions", cell: (r) => rupees(r.total_deductions), end: true }, { head: "Paid", cell: (r) => <b>{rupees(r.net)}</b>, end: true },
            ]} />}
          </Load>
        </Section>
      )}
      {(own || can(user!, "asset:view")) && (
        <Section title={own ? "Equipment you hold" : "Equipment held"}>
          <Load from={held} rows={2}>{(rows) => <Table rows={rows} empty="No equipment issued." columns={[{ head: "Item", cell: (r) => r.name }, { head: "Code", cell: (r) => r.asset_code }, { head: "Serial number", cell: (r) => r.serial_number || "Not added" }, { head: "Status", cell: (r) => <Status value={r.status} /> }]} />}</Load>
        </Section>
      )}
      {bank.data && (
        <Section title="Bank and ID" actions={can(user!, "employee_confidential:edit") && <button className="btn btn-ghost" onClick={() => setOpen("bank")}>Edit</button>}>
          <Facts items={BANK.map(([k, label]) => [label, bank.data![k]])} />
        </Section>
      )}

      {open === "edit" && divisions.data && people.data && <Dialog wide title={`Edit ${p.full_name}`} onClose={close}><RecordForm submit="Save changes" onDone={close} initial={p as unknown as Record<string, unknown>} fields={employeeFields(divisions.data, people.data.filter((x) => x.id !== p.id), false)} save={(v) => api.put(`/api/employees/${id}`, numbers(v, "division_id", "reporting_officer_id"))} /></Dialog>}
      {open === "status" && <Dialog title="Change status" onClose={close}><RecordForm submit="Save status" onDone={close} initial={{ status: p.status, exit_date: p.exit_date, exit_reason: p.exit_reason }} fields={[{ name: "status", label: "Status", type: "select", required: true, options: ["active", "on_notice", "separated"].map((s) => [s, words(s)]) }, { name: "exit_date", label: "Last working day", type: "date", hint: "Needed when someone has left." }, { name: "exit_reason", label: "Reason for leaving", wide: true }]} save={(v) => api.put(`/api/employees/${id}/status`, v)} /></Dialog>}
      {open === "bank" && <Dialog title="Bank and ID" onClose={close}><RecordForm submit="Save" onDone={close} initial={bank.data} fields={BANK.map(([name, label]) => ({ name, label }))} save={(v) => api.put(`/api/employees/${id}/confidential`, v)} /></Dialog>}
      {open === "salary" && <Dialog title="Monthly salary" onClose={close}><RecordForm submit="Save salary" onDone={close} fields={[
        { name: "effective_from", label: "Starts from", type: "date", required: true }, { name: "basic", label: "Basic", type: "number", min: 0, required: true },
        ...([["hra", "House rent allowance"], ["other_allowances", "Other allowances"], ["pf_deduction", "PF"], ["esi_deduction", "ESI"], ["professional_tax", "Professional tax"], ["tds", "TDS"]] as const).map(([name, label]) => ({ name, label, type: "number" as const, min: 0 })),
        { name: "bank_account_number", label: "Account number" }, { name: "bank_ifsc", label: "IFSC" },
      ]} save={(v) => api.post(`/api/payroll/employees/${id}/structure`, Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null)))} /></Dialog>}
    </Page>
  );
}
