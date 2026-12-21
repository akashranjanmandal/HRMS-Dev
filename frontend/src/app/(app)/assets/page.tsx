"use client";

import { useState } from "react";
import { can } from "@/components/nav";
import { Employee } from "@/components/Person";
import { day, Dialog, Facts, Figures, Load, Page, Pick, Problem, RecordForm, rupees, SearchBox, Status, Table, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

interface Asset { id: number; asset_code: string; name: string; category: string; serial_number: string; purchase_value: number; purchase_date: string | null; division_id: number | null; custodian_employee_id: number | null; custodian_name: string | null; condition: string; status: string; disposal_notes: string; project_id: number | null; project_name: string | null; site_id: number | null; site_name: string | null; due_back: string | null; sold_to: string; sale_value: number | null }
interface Move { id: number; kind: string; from_name: string | null; to_name: string | null; due_back: string | null; notes: string; created_at: string }
type Named = { id: number; name: string };
const named = (list?: Named[]) => (list ?? []).map((x) => [String(x.id), x.name] as [string, string]);
const options = (list: string[]) => list.map((c) => [c, words(c)] as [string, string]);
const KINDS = options(["field_equipment", "it_equipment", "vehicle", "furniture", "other"]);

export default function AssetsPage() {
  const { user } = useAuth();
  const list = useData<Asset[]>("/api/assets");
  const people = useData<Employee[]>(can(user!, "asset:edit") ? "/api/employees" : null);
  const org = can(user!, "organisation:view") && can(user!, "asset:edit");
  const projects = useData<Named[]>(org ? "/api/projects" : null);
  const sites = useData<Named[]>(org ? "/api/sites" : null);
  const divisions = useData<Named[]>((can(user!, "asset:create") || can(user!, "asset:edit")) && can(user!, "organisation:view") ? "/api/divisions" : null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [step, setStep] = useState<"" | "issue" | "transfer" | "repair" | "dispose" | "place" | "history">("");
  const [adding, setAdding] = useState(false);
  const { busy, error, run } = useAction();
  const open = list.data?.find((a) => a.id === openId);
  const moves = useData<Move[]>(open && step === "history" ? `/api/assets/${open.id}/history` : null);
  const close = () => { setOpenId(null); setStep(""); };
  const back = () => setStep("");
  const edit = can(user!, "asset:edit");
  const staff = (people.data ?? []).filter((p) => p.status === "active").map((p) => [String(p.id), p.full_name] as [string, string]);

  return (
    <Page title="Assets" actions={can(user!, "asset:create") && <button className="btn btn-primary" onClick={() => setAdding(true)}>Add asset</button>}>
      <Load from={list} rows={7}>
        {(all) => (
          <div className="grid gap-8">
            <Figures items={[["In total", all.length], ["With staff", all.filter((a) => a.status === "issued").length], ["In store", all.filter((a) => a.status === "in_store").length], ["Bought for", rupees(all.reduce((n, a) => n + a.purchase_value, 0))]]} />
            <div className="grid gap-2">
              <div className="flex flex-wrap gap-3">
                <SearchBox label="Item, code or person" value={q} onChange={setQ} />
                <Pick label="Status" value={status} onChange={setStatus} options={[["", "Any status"], ...options(["in_store", "issued", "pending_return_approval", "disposed"])]} />
              </div>
              <Table rows={all.filter((a) => (!status || a.status === status) && `${a.name} ${a.asset_code} ${a.custodian_name} ${a.serial_number}`.toLowerCase().includes(q.toLowerCase()))} empty="No asset matches." onOpen={(a) => setOpenId(a.id)} columns={[
                { head: "Item", cell: (a) => a.name }, { head: "Code", cell: (a) => a.asset_code }, { head: "Type", cell: (a) => words(a.category) }, { head: "Held by", cell: (a) => a.custodian_name ?? "No one" }, { head: "Return by", cell: (a) => (a.due_back ? day(a.due_back) : "") }, { head: "Condition", cell: (a) => words(a.condition) }, { head: "Status", cell: (a) => <Status value={a.status} /> },
              ]} />
            </div>
          </div>
        )}
      </Load>
      {open && (
        <Dialog wide title={open.name} onClose={close}>
          <div className="grid gap-6">
            {!step && <Facts items={[["Code", open.asset_code], ["Status", <Status key="s" value={open.status} />], ["Held by", open.custodian_name ?? "No one"], ["Type", words(open.category)], ["Serial number", open.serial_number], ["Condition", words(open.condition)], ["Bought for", rupees(open.purchase_value)], ["Kept at", open.site_name ?? "Not set"], ["Project", open.project_name ?? "None"], ...(open.due_back ? [["Return by", day(open.due_back)] as [string, string]] : []), ...(open.disposal_notes ? [["Disposal", open.disposal_notes] as [string, string]] : []), ...(open.sold_to ? [["Sold to", `${open.sold_to}${open.sale_value !== null ? ` for ${rupees(open.sale_value)}` : ""}`] as [string, string]] : [])]} />}
            {error && <Problem message={error} />}
            {!step && (
              <div className="flex flex-wrap gap-3">
                {edit && open.status === "in_store" && <button className="btn btn-primary" onClick={() => setStep("issue")}>Give to someone</button>}
                {edit && open.status === "issued" && <button className="btn btn-primary" onClick={() => setStep("transfer")}>Move to someone else</button>}
                {edit && open.status === "issued" && <button className="btn btn-ghost" disabled={busy} onClick={async () => { if (await run(() => api.post(`/api/assets/${open.id}/return`, {}))) close(); }}>Return to store</button>}
                {edit && open.status !== "disposed" && <button className="btn btn-ghost" onClick={() => setStep("repair")}>Record a repair</button>}
                {org && open.status !== "disposed" && <button className="btn btn-ghost" onClick={() => setStep("place")}>Change place</button>}
                <button className="btn btn-ghost" onClick={() => setStep("history")}>History</button>
                {can(user!, "asset:delete") && open.status === "in_store" && <button className="btn btn-ghost" style={{ color: "var(--color-bad)" }} onClick={() => setStep("dispose")}>Dispose</button>}
              </div>
            )}
            {(step === "issue" || step === "transfer") && <RecordForm submit={step === "issue" ? "Send for approval" : "Move now"} onDone={close} fields={[{ name: "who", label: "Person", type: "select", required: true, options: staff, wide: true }, { name: "due_back", label: "Return by", type: "date" }, { name: "notes", label: "Notes", wide: true }]} save={(v) => api.post(`/api/assets/${open.id}/${step}`, { [step === "issue" ? "employee_id" : "to_employee_id"]: Number(v.who), notes: v.notes, due_back: v.due_back })} />}
            {step === "repair" && <RecordForm submit="Save" onDone={close} initial={{ condition: "good" }} fields={[{ name: "notes", label: "What was wrong or fixed", type: "textarea", required: true }, { name: "condition", label: "Condition now", type: "select", required: true, options: options(["new", "good", "fair", "needs_repair"]) }]} save={(v) => api.post(`/api/assets/${open.id}/repair`, v)} />}
            {step === "place" && <RecordForm submit="Save" onDone={back} initial={{ ...open }} fields={[{ name: "site_id", label: "Kept at", type: "select", options: named(sites.data) }, { name: "project_id", label: "Project", type: "select", options: named(projects.data) }, { name: "division_id", label: "Division", type: "select", options: named(divisions.data) }]} save={(v) => api.put(`/api/assets/${open.id}/place`, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x ? Number(x) : null])))} />}
            {step === "history" && <Load from={moves} rows={3}>{(rows) => <Table rows={rows} empty="Nothing has happened to it yet." columns={[{ head: "What", cell: (m) => words(m.kind) }, { head: "Date", cell: (m) => day(m.created_at) }, { head: "From", cell: (m) => m.from_name ?? "Store" }, { head: "To", cell: (m) => m.to_name ?? "Store" }, { head: "Notes", cell: (m) => m.notes || "None" }]} />}</Load>}
            {step === "dispose" && <RecordForm submit="Dispose for good" onDone={close} fields={[{ name: "notes", label: "How it was sold, scrapped or lost", type: "textarea", required: true, hint: "It can't be issued again after this." }, { name: "sold_to", label: "Sold to" }, { name: "sale_value", label: "Sold for, in rupees", type: "number", min: 0 }]} save={(v) => api.post(`/api/assets/${open.id}/dispose`, v)} />}
            {step && <button className="font-semibold underline justify-self-start" onClick={back}>Back</button>}
          </div>
        </Dialog>
      )}
      {adding && <Dialog wide title="Add asset" onClose={() => setAdding(false)}><RecordForm submit="Add asset" onDone={() => setAdding(false)} initial={{ category: "it_equipment", division_id: user!.scope === "division" ? divisions.data?.[0]?.id : "" }} fields={[
        { name: "name", label: "Item", required: true }, { name: "category", label: "Type", type: "select", required: true, options: KINDS }, { name: "serial_number", label: "Serial number" }, { name: "purchase_value", label: "Price in rupees", type: "number", min: 0, required: true },
        { name: "purchase_date", label: "Bought on", type: "date" }, { name: "invoice_number", label: "Invoice number" }, ...(divisions.data ? [{ name: "division_id", label: "Division", type: "select" as const, options: divisions.data.map((d) => [String(d.id), d.name] as [string, string]), hint: "Leave empty if everyone shares it." }] : []), { name: "specification", label: "Details", type: "textarea" },
      ]} save={(v) => api.post("/api/assets", { ...v, division_id: v.division_id ? Number(v.division_id) : null })} /></Dialog>}
    </Page>
  );
}
