"use client";

import { useState } from "react";
import { api, openFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";
import { can } from "./nav";
import type { Employee } from "./Person";
import { Confirm, day, Dialog, Facts, Load, Pick, Problem, RecordForm, SearchBox, Section, Status, Table } from "./ui";

interface Version { id: number; number: number; file_name: string; size: number; uploaded_by: string; created_at: string }
export interface Doc {
  id: number; title: string; category: string; employee_id: number | null; employee_name: string | null; project_name: string | null; download_blocked: boolean; keep_until: string | null;
  verified_at: string | null; versions: Version[]; can_open: boolean; can_edit: boolean;
}
const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

/** Documents of one person, or everything this user may see when no person is given. */
export function Documents({ employeeId, title = "Documents" }: { employeeId?: number; title?: string }) {
  const { user } = useAuth();
  const own = !!employeeId && employeeId === user!.employee_id;
  const manage = user!.scope !== "own" && can(user!, "document:create");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const docs = useData<Doc[]>(`/api/documents${employeeId ? `?employee_id=${employeeId}` : ""}`);
  const types = useData<string[]>("/api/documents/categories");
  const [adding, setAdding] = useState(false);
  const people = useData<Employee[]>(adding && !employeeId && manage && can(user!, "employee:view") ? "/api/employees" : null);
  const projects = useData<{ id: number; name: string }[]>(adding && !employeeId && manage && can(user!, "organisation:view") ? "/api/projects" : null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [step, setStep] = useState<"" | "version" | "delete">("");
  const { busy, error, run } = useAction();
  const open = docs.data?.find((d) => d.id === openId);
  const mine = open?.employee_id != null && open.employee_id === user!.employee_id;
  const close = () => { setOpenId(null); setStep(""); };
  const list = types.data ?? [];

  return (
    <Section title={title} actions={<>
      {!employeeId && <><SearchBox label="Name, person or file" value={q} onChange={setQ} /><Pick label="Type" value={type} onChange={setType} options={[["", "Any type"], ...list.map((t) => [t, t] as [string, string])]} /></>}
      {(own || manage || (!employeeId && user!.employee_id)) && <button className="btn btn-primary" onClick={() => setAdding(true)}>Add document</button>}
    </>}>
      <Load from={docs} rows={4}>
        {(rows) => <Table empty="No documents here." onOpen={(d) => setOpenId(d.id)}
          rows={rows.filter((d) => (!type || d.category === type) && `${d.title} ${d.employee_name} ${d.project_name} ${d.versions.map((v) => v.file_name)}`.toLowerCase().includes(q.toLowerCase()))}
          columns={[
            { head: "Document", cell: (d) => d.title }, { head: "Type", cell: (d) => d.category }, ...(employeeId ? [] : [{ head: "For", cell: (d: Doc) => d.employee_name ?? d.project_name ?? "Everyone" }]),
            { head: "Version", cell: (d) => d.versions[0]?.number, end: true }, { head: "Updated", cell: (d) => day(d.versions[0]?.created_at) }, { head: "Checked", cell: (d) => (d.verified_at ? <Status value="Verified" /> : d.employee_id ? "Not yet" : "Not needed") },
          ]} />}
      </Load>

      {adding && <Dialog title="Add document" onClose={() => setAdding(false)}><RecordForm submit="Upload" onDone={() => setAdding(false)} initial={{ employee_id: employeeId ?? (manage ? "" : user!.employee_id) }} fields={[
        { name: "title", label: "Name", required: true, wide: true }, { name: "category", label: "Type", type: "select", required: true, options: list.filter((t) => t !== "Policy" || (manage && !employeeId)).map((t) => [t, t]) },
        ...(people.data ? [{ name: "employee_id", label: "Person", type: "select" as const, options: people.data.map((p) => [String(p.id), p.full_name] as [string, string]), hint: "Leave empty for a shared document." }] : []),
        ...(projects.data ? [{ name: "project_id", label: "Project", type: "select" as const, options: projects.data.map((p) => [String(p.id), p.name] as [string, string]) }] : []),
        { name: "file", label: "File", type: "file", required: true, wide: true },
        ...(manage ? [{ name: "keep_until", label: "Delete after", type: "date" as const }, { name: "download_blocked", label: "Only editors can open it", type: "checkbox" as const, wide: true }] : []),
      ]} save={(v) => api.upload("/api/documents", { ...v, employee_id: v.employee_id ?? employeeId ?? (manage ? null : user!.employee_id) })} /></Dialog>}

      {open && step === "delete" && <Confirm title={`Delete ${open.title}`} text="All versions are deleted for good." yes="Delete" work={() => api.del(`/api/documents/${open.id}`)} onClose={close} />}
      {open && step !== "delete" && (
        <Dialog wide title={open.title} onClose={close}>
          <div className="grid gap-6">
            {error && <Problem message={error} />}
            {step === "version" ? <RecordForm submit="Upload new version" onDone={() => setStep("")} fields={[{ name: "file", label: "File", type: "file", required: true, wide: true }]} save={(v) => api.upload(`/api/documents/${open.id}/versions`, v)} /> : <>
              <Facts items={[["Type", open.category], ["For", open.employee_name ?? open.project_name ?? "Everyone"], ["Checked", open.verified_at ? day(open.verified_at) : "Not yet"], ...(open.keep_until ? [["Deleted after", day(open.keep_until)] as [string, string]] : [])]} />
              <Table rows={open.versions} empty="No file." columns={[
                { head: "Version", cell: (v) => v.number }, { head: "File", cell: (v) => <span className="break-all">{v.file_name}</span> }, { head: "Size", cell: (v) => size(v.size) }, { head: "Added", cell: (v) => day(v.created_at) },
                { head: "", end: true, cell: (v) => open.can_open ? <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => openFile(`/api/documents/versions/${v.id}/file`))}>Open</button> : "Restricted" },
              ]} />
              <div className="flex flex-wrap gap-3">
                {(mine || open.can_edit) && <button className="btn btn-primary" onClick={() => setStep("version")}>Add new version</button>}
                {open.can_edit && !mine && open.employee_id && <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => api.put(`/api/documents/${open.id}`, { verified: !open.verified_at }))}>{open.verified_at ? "Remove check" : "Mark as checked"}</button>}
                {((mine && !open.verified_at) || (open.can_edit && can(user!, "document:delete"))) && <button className="btn btn-ghost" style={{ color: "var(--color-bad)" }} onClick={() => setStep("delete")}>Delete</button>}
              </div>
            </>}
          </div>
        </Dialog>
      )}
    </Section>
  );
}

interface Policy { id: number; title: string; version: number; accepted_at: string | null }
/** Policies to read and accept. Stays hidden until there is one. */
export function Policies() {
  const { user } = useAuth();
  const list = useData<Policy[]>(user!.employee_id ? "/api/documents/policies/mine" : null);
  const [read, setRead] = useState<number[]>([]);
  const { busy, error, run } = useAction();
  if (!list.data?.length) return null;
  return (
    <Section title="Policies">
      {error && <div className="mt-3"><Problem message={error} /></div>}
      <ul>
        {list.data.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3" style={{ borderBottom: "1px solid var(--color-line)" }}>
            <div><p className="font-semibold">{p.title}</p>{p.accepted_at ? <Status value="accepted" /> : "Read and accept"}</div>
            <span className="inline-flex gap-2">
              <button className="btn btn-ghost" disabled={busy} onClick={() => run(async () => { await openFile(`/api/documents/versions/${p.id}/file`); setRead((r) => [...r, p.id]); })}>Open</button>
              {!p.accepted_at && read.includes(p.id) && <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api.post(`/api/documents/policies/${p.id}/accept`))}>Accept</button>}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
