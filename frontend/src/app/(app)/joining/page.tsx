"use client";

import { useState } from "react";
import { can } from "@/components/nav";
import type { Employee } from "@/components/Person";
import { day, Dialog, Load, Page, plural, Problem, RecordForm, SearchBox, Section, Status, Table, Tabs } from "@/components/ui";
import { api, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

interface Row { id: number; name: string; job: string; division: string; date: string | null; total: number; done: number; form: string }
interface Task { id: number; label: string; status: string }
interface Session { id: number; title: string; scheduled_date: string | null; materials_url: string }
interface Guest { id: number; employee_id: number; employee_name: string; attended: boolean; confirmed_by_candidate: boolean }
type Tab = "joining" | "leaving" | "orientation";

export default function JoiningPage() {
  const [tab, setTab] = useState<Tab>("joining");
  return (
    <Page title="Joining and leaving">
      <Tabs label="Joining and leaving" value={tab} onChange={setTab} options={[["joining", "Joining"], ["leaving", "Leaving"], ["orientation", "Orientation"]]} />
      <div key={tab} className="fade-in">{tab === "orientation" ? <Orientation /> : <People kind={tab} />}</div>
    </Page>
  );
}

function People({ kind }: { kind: "joining" | "leaving" }) {
  const list = useData<Row[]>(`/api/checklists?kind=${kind}`);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const open = list.data?.find((r) => r.id === openId);
  return (
    <Section title={kind === "joining" ? "New joiners" : "People leaving"} actions={<SearchBox label="Find a person" value={q} onChange={setQ} />}>
      <Load from={list}>
        {(rows) => <Table rows={rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))} empty={kind === "joining" ? "No one is joining right now." : "No one is leaving right now."} onOpen={(r) => setOpenId(r.id)} columns={[
          { head: "Person", cell: (r) => r.name }, { head: "Job", cell: (r) => r.job }, { head: "Division", cell: (r) => r.division }, { head: kind === "joining" ? "Joins" : "Last day", cell: (r) => day(r.date) },
          ...(kind === "joining" ? [{ head: "Joining form", cell: (r: Row) => (r.form === "none" ? "Not sent" : <Status value={r.form} />) }] : []), { head: "Tasks done", cell: (r) => `${r.done} of ${r.total}`, end: true },
        ]} />}
      </Load>
      {open && <Checklist person={open} kind={kind} onClose={() => setOpenId(null)} />}
    </Section>
  );
}

function Checklist({ person, kind, onClose }: { person: Row; kind: string; onClose: () => void }) {
  const { user } = useAuth();
  const tasks = useData<Task[]>(`/api/employees/${person.id}/onboarding-tasks?kind=${kind}`);
  const [sent, setSent] = useState<{ link: string; emailed: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const { busy, error, run } = useAction();
  const edit = can(user!, "onboarding:edit");
  const set = (t: Task, status: string) => run(() => api.put(`/api/onboarding-tasks/${t.id}`, { status, notes: "" }));
  return (
    <Dialog wide title={person.name} onClose={onClose}>
      <div className="grid gap-6">
        {error && <Problem message={error} />}
        {kind === "joining" && (
          <div className="flex flex-wrap gap-3">
            {edit && <button className="btn btn-primary" disabled={busy} onClick={() => run(async () => { setCopied(false); setSent(await api.post(`/api/employees/${person.id}/joining-form`)); })}>{person.form === "none" ? "Create joining form link" : "Create a new link"}</button>}
            {can(user!, "recruitment:view") && (["pdf", "docx"] as const).map((f) => <button key={f} className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/employees/${person.id}/appointment-letter?format=${f}`))}>Appointment letter, {f === "pdf" ? "PDF" : "Word"}</button>)}
          </div>
        )}
        {sent && (
          <div className="grid gap-3 p-4" style={{ background: "var(--color-surface-2)", borderRadius: "var(--radius)" }}>
            <p>{sent.emailed ? "The link is on its way by email." : "Email is not switched on, so send this link yourself."} It works for 14 days.</p>
            <p className="break-all text-sm">{sent.link}</p>
            <div><button className="btn btn-ghost" onClick={() => run(async () => { await navigator.clipboard.writeText(sent.link); setCopied(true); })}>{copied ? "Copied" : "Copy link"}</button></div>
          </div>
        )}
        <Load from={tasks}>
          {(rows) => <ul>{rows.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3" style={{ borderTop: "1px solid var(--color-line)" }}>
              <label className="flex items-center gap-3 min-h-11"><input type="checkbox" className="w-5 h-5 flex-none" checked={t.status === "done"} disabled={!edit || busy || t.status === "not_applicable"} onChange={(e) => set(t, e.target.checked ? "done" : "pending")} /><span style={{ color: t.status === "not_applicable" ? "var(--color-ink-faint)" : undefined }}>{t.label}</span></label>
              {edit && t.status !== "done" && <button className="underline text-sm" disabled={busy} onClick={() => set(t, t.status === "pending" ? "not_applicable" : "pending")}>{t.status === "pending" ? "Not needed" : "Needed after all"}</button>}
            </li>
          ))}</ul>}
        </Load>
      </div>
    </Dialog>
  );
}

function Orientation() {
  const { user } = useAuth();
  const sessions = useData<Session[]>("/api/orientation-sessions");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Session | null>(null);
  const edit = can(user!, "onboarding:edit");
  return (
    <Section title="Sessions" actions={edit && <button className="btn btn-primary" onClick={() => setAdding(true)}>Add session</button>}>
      <Load from={sessions}>{(rows) => <Table rows={rows} empty="No sessions yet." onOpen={setOpen} columns={[{ head: "Session", cell: (s) => s.title }, { head: "Date", cell: (s) => day(s.scheduled_date) }]} />}</Load>
      {adding && <Dialog title="Add session" onClose={() => setAdding(false)}><RecordForm submit="Save" onDone={() => setAdding(false)} fields={[{ name: "title", label: "Name", required: true, wide: true }, { name: "scheduled_date", label: "Date", type: "date" }, { name: "materials_url", label: "Link to material" }]} save={(v) => api.post("/api/orientation-sessions", v)} /></Dialog>}
      {open && <Guests session={open} edit={edit} onClose={() => setOpen(null)} />}
    </Section>
  );
}

function Guests({ session, edit, onClose }: { session: Session; edit: boolean; onClose: () => void }) {
  const guests = useData<Guest[]>(`/api/orientation-sessions/${session.id}/attendees`);
  const people = useData<Employee[]>(edit ? "/api/employees" : null);
  const [who, setWho] = useState("");
  const { busy, error, run } = useAction();
  const free = people.data?.filter((p) => p.status === "active" && !guests.data?.some((g) => g.employee_id === p.id)) ?? [];
  return (
    <Dialog wide title={session.title} onClose={onClose}>
      <div className="grid gap-5">
        {edit && <div className="flex flex-wrap gap-3">
          <select className="input w-auto max-w-full" aria-label="Person" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Choose a person</option>{free.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>
          <button className="btn btn-primary" disabled={busy || !who} onClick={async () => { if (await run(() => api.post(`/api/orientation-sessions/${session.id}/attendees`, { employee_id: Number(who) }))) setWho(""); }}>Invite</button>
        </div>}
        {error && <Problem message={error} />}
        <Load from={guests} rows={3}>{(rows) => <>
          <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{plural(rows.length, "person", "people")} invited, {rows.filter((g) => g.attended).length} attended</p>
          <Table rows={rows} empty="No one is invited yet." columns={[
            { head: "Person", cell: (g) => g.employee_name }, { head: "Attended", cell: (g) => (g.attended ? "Yes" : "Not yet") }, { head: "Confirmed by them", cell: (g) => (g.confirmed_by_candidate ? "Yes" : "Not yet") },
            { head: "", end: true, cell: (g) => edit && !g.attended && <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => api.put(`/api/orientation-attendance/${g.id}/mark-attended`))}>Mark attended</button> },
          ]} />
        </>}</Load>
      </div>
    </Dialog>
  );
}
