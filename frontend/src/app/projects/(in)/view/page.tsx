"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Money } from "@/components/projects/Money";
import { Reports } from "@/components/projects/Reports";
import { Files } from "@/components/projects/Files";
import { Risks } from "@/components/projects/Risks";
import { Tasks } from "@/components/projects/Tasks";
import { Bar } from "@/components/projects/Bar";
import { Confirm, day, Dialog, Facts, Figures, Load, moment, Page, RecordForm, Section, Skeleton, Status, Table, Tabs, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { hours, type Milestone, type Project } from "@/lib/projects";

type Tab = "overview" | "tasks" | "files" | "money" | "reports" | "history";
interface Change { id: number; at: string; who: string; what: string; summary: string; detail: Record<string, { old: unknown; new: unknown }> | null }

export default function Page_() {
  return <Suspense fallback={<Skeleton />}><View /></Suspense>;
}

function View() {
  const id = Number(useSearchParams().get("id"));
  const project = useData<Project>(id ? `/api/pma/projects/${id}` : null);
  const [tab, setTab] = useState<Tab>("overview");
  const [editing, setEditing] = useState(false);
  if (!id) return <Page title="Project not found"><p>Choose one from the list.</p></Page>;
  return (
    <Load from={project}>{(p) => (
      <Page title={p.name} note={<span className="flex flex-wrap gap-x-5"><span>{p.code}</span>{p.client && <span>{p.client}</span>}<Status value={p.status} /></span>} actions={p.can.plan && <button className="btn btn-ghost" onClick={() => setEditing(true)}>Edit plan</button>}>
        <Tabs label="Project" value={tab} onChange={setTab} options={[["overview", "Overview"], ["tasks", "Tasks"], ["files", "Files"], ...(p.can.money ? [["money", "Budget"] as [Tab, string]] : []), ["reports", "Reports"], ...(p.can.history ? [["history", "History"] as [Tab, string]] : [])]} />
        {tab === "overview" && <About p={p} />}
        {tab === "tasks" && <Tasks project={p} />}
        {tab === "files" && <Files projectId={id} add={p.can.add_task || p.can.money_edit} money={p.can.money} />}
        {tab === "money" && <Money id={id} edit={p.can.money_edit} />}
        {tab === "reports" && <Reports id={id} plan={p.can.plan} />}
        {tab === "history" && <History id={id} />}
        {editing && (
          <Dialog title="Project plan" onClose={() => setEditing(false)}>
            <RecordForm submit="Save" initial={{ ...p }} onDone={() => setEditing(false)} save={(v) => api.put(`/api/pma/projects/${id}`, v)} fields={[
              { name: "status", label: "Status", type: "select", required: true, options: ["planned", "active", "on_hold", "completed"].map((s) => [s, words(s)]), wide: true },
              { name: "start_date", label: "Start", type: "date" }, { name: "end_date", label: "End", type: "date" },
              { name: "summary", label: "Description", type: "textarea" }, { name: "objectives", label: "Objectives", type: "textarea" }, { name: "reporting", label: "Reports the client expects", type: "textarea" },
            ]} />
          </Dialog>
        )}
      </Page>
    )}</Load>
  );
}

function About({ p }: { p: Project }) {
  const equipment = useData<{ id: number; name: string; code: string; holder: string | null }[]>(`/api/pma/projects/${p.id}/equipment`);
  const time = useData<{ id: number; name: string; hours: number; approved: number }[]>(`/api/pma/projects/${p.id}/hours`);
  const [m, setM] = useState<Partial<Milestone> | null>(null);
  const [remove, setRemove] = useState<Milestone | null>(null);
  const spent = new Map(time.data?.map((t) => [t.id, t.hours]));
  return (
    <div className="grid gap-10">
      <div className="grid gap-5 max-w-3xl">
        <Bar value={p.progress} label="Progress" />
        <Figures items={[["Tasks done", `${p.done} of ${p.tasks}`], ["Late", p.late], ["Time", hours(p.hours)]]} />
      </div>
      <Facts items={[["Start", day(p.start_date)], ["End", day(p.end_date)], ["Division", p.division], ["Project lead", p.lead], ["Division head", p.head], ["Client", p.client], ["Description", p.summary], ["Objectives", p.objectives], ["Reports the client expects", p.reporting]]} />
      <div className="grid xl:grid-cols-2 gap-10 items-start">
        <Section title="Milestones and deliverables" actions={p.can.plan && <button className="btn btn-ghost" onClick={() => setM({})}>Add</button>}>
          <Table rows={p.milestones} empty="None yet." onOpen={p.can.plan ? setM : undefined} columns={[
            { head: "Name", cell: (x) => x.name }, { head: "Kind", cell: (x) => words(x.kind) }, { head: "Due", cell: (x) => day(x.due_date) },
            { head: "Status", cell: (x) => x.done_on ? <Status value="done" /> : x.late ? <span style={{ color: "var(--color-bad)" }}>Late</span> : "Open" },
          ]} />
        </Section>
        <Section title="Team">
          <Table rows={p.team} empty="No one is on this project." columns={[
            { head: "Name", cell: (t) => t.name }, { head: "Role", cell: (t) => t.role }, { head: "Share", end: true, cell: (t) => `${t.share}%` }, { head: "Time", end: true, cell: (t) => (spent.has(t.id) ? hours(spent.get(t.id)!) : "") },
          ]} />
        </Section>
      </div>
      <Risks p={p} />
      {!!equipment.data?.length && <Section title="Equipment"><Table rows={equipment.data} empty="" columns={[{ head: "Item", cell: (a) => a.name }, { head: "Code", cell: (a) => a.code }, { head: "With", cell: (a) => a.holder ?? "Store" }]} /></Section>}
      {m && (
        <Dialog title={m.id ? "Change" : "Add milestone or deliverable"} onClose={() => setM(null)}>
          <RecordForm submit="Save" initial={{ kind: "milestone", ...m, done: !!m.done_on }} onDone={() => setM(null)} fields={[{ name: "name", label: "Name", required: true, wide: true }, { name: "kind", label: "Kind", type: "select", required: true, options: [["milestone", "Milestone"], ["deliverable", "Deliverable"]] }, { name: "due_date", label: "Due", type: "date", required: true }, ...(m.id ? [{ name: "done", label: "Done", type: "checkbox" as const }] : [])]}
            save={(v) => (m.id ? api.put(`/api/pma/milestones/${m.id}`, v) : api.post(`/api/pma/projects/${p.id}/milestones`, v))} />
          {m.id && <div className="pt-4"><button className="btn btn-ghost" onClick={() => { setRemove(m as Milestone); setM(null); }}>Delete</button></div>}
        </Dialog>
      )}
      {remove && <Confirm title="Delete this?" text={remove.name} yes="Delete" work={() => api.del(`/api/pma/milestones/${remove.id}`)} onClose={() => setRemove(null)} />}
    </div>
  );
}

const WHAT: Record<string, string> = { plans: "Plan", tasks: "Task", milestones: "Milestone", budget_lines: "Budget line", expenses: "Spending", reports: "Report", risks: "Risk or issue" };
const VERB: Record<string, string> = { created: "added", changed: "changed", deleted: "deleted" };
const NAMES: Record<string, string> = { done_on: "finished on", assignee_id: "person", milestone_id: "milestone", line_id: "budget line", percent: "done %", author_user_id: "" };

function History({ id }: { id: number }) {
  const list = useData<Change[]>(`/api/pma/projects/${id}/history`);
  return (
    <Load from={list}>{(rows) => (
      <Table rows={rows} empty="Nothing has changed yet." columns={[
        { head: "When", cell: (c) => moment(c.at) }, { head: "Who", cell: (c) => c.who },
        { head: "What", cell: (c) => { const [what, verb] = c.what.split("."); return `${WHAT[what] ?? words(what)} ${VERB[verb] ?? verb}`; } },
        { head: "Details", cell: (c) => [c.summary, Object.keys(c.detail ?? {}).filter((k) => k !== "figures" && k !== "sections" && NAMES[k] !== "").map((k) => NAMES[k] ?? k.replace(/_/g, " ")).join(", ")].filter(Boolean).join(": ") },
      ]} />
    )}</Load>
  );
}
