"use client";

import { useState } from "react";
import { api, downloadFile } from "@/lib/api";
import { useAction, useData } from "@/lib/data";
import { hours, type Report } from "@/lib/projects";
import { Dialog, Figures, Load, Problem, RecordForm, rupees, Section, Status, Table, words } from "@/components/ui";
import { Decide } from "./Decide";
import { ReportFormat } from "./ReportFormat";

export function ReportDialog({ report: first, onClose }: { report: Report; onClose: () => void }) {
  const [r, setR] = useState(first);
  const { busy, error, run } = useAction();
  const f = r.figures;
  return (
    <Dialog title={r.title} wide onClose={onClose}>
      <div className="grid gap-7">
        <p className="flex flex-wrap gap-x-6 gap-y-1"><span>{r.project}</span><Status value={r.status} /><span>{r.author}</span>{r.status === "approved" && <span>Approved by {r.decided_by}</span>}</p>
        {r.remark && <Problem message={r.remark} />}
        {r.kind === "progress"
          ? <Figures items={[["Progress", `${f.progress}%`], ["Time", hours(f.hours!)], ["People", f.people], ["Tasks finished", f.finished], ["Late", f.late]]} />
          : <Figures items={[["Budget", rupees(f.budget!)], ["This month", rupees(f.month!)], ["Spent so far", rupees(f.spent!)], ["Left", rupees(f.left!)]]} />}
        {r.kind === "financial" && <Table rows={f.lines!.map((x, id) => ({ ...x, id }))} empty="No budget yet." columns={[{ head: "Line", cell: (x) => x.name }, { head: "Budget", end: true, cell: (x) => rupees(x.budget) }, { head: "This month", end: true, cell: (x) => rupees(x.month) }, { head: "Spent", end: true, cell: (x) => rupees(x.spent) }, { head: "Left", end: true, cell: (x) => rupees(x.left) }]} />}
        {r.can.edit ? (
          <RecordForm key={r.id} submit="Save" onDone={() => {}} initial={Object.fromEntries(r.sections.map((x, i) => [`s${i}`, x.text]))} fields={r.sections.map((x, i) => ({ name: `s${i}`, label: x.title, type: "textarea" as const }))}
            save={async (v) => setR(await api.put<Report>(`/api/pma/reports/${r.id}`, { sections: r.sections.map((x, i) => ({ title: x.title, text: v[`s${i}`] })) }))} />
        ) : r.sections.filter((x) => x.text).map((x) => <div key={x.title}><h3 className="font-semibold">{x.title}</h3><p className="whitespace-pre-line">{x.text}</p></div>)}
        {r.can.decide && <Decide path={`/api/pma/reports/${r.id}/decide`} onDone={onClose} />}
        {error && <Problem message={error} />}
        <div className="flex flex-wrap gap-3">
          {r.can.edit && <button className="btn btn-primary" disabled={busy} onClick={async () => { if (await run(() => api.post(`/api/pma/reports/${r.id}/submit`))) onClose(); }}>Send for approval</button>}
          {["pdf", "docx"].map((k) => <button key={k} className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/pma/reports/${r.id}/file?format=${k}`))}>{k === "pdf" ? "PDF" : "Word"}</button>)}
        </div>
      </div>
    </Dialog>
  );
}

export function Reports({ id, plan }: { id: number; plan: boolean }) {
  const list = useData<{ kinds: string[]; reports: Report[] }>(`/api/pma/projects/${id}/reports`);
  const [open, setOpen] = useState<Report | null>(null);
  const [adding, setAdding] = useState(false);
  const [format, setFormat] = useState(false);
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - i, 1));
  return (
    <Section title="Monthly reports" actions={<>{plan && <button className="btn btn-ghost" onClick={() => setFormat(true)}>Format</button>}{!!list.data?.kinds.length && <button className="btn btn-primary" onClick={() => setAdding(true)}>New report</button>}</>}>
      <Load from={list}>{({ reports, kinds }) => (
        <>
          <Table rows={reports} empty="No reports yet." onOpen={setOpen} columns={[{ head: "Report", cell: (r) => r.title }, { head: "Status", cell: (r) => <Status value={r.status} /> }, { head: "Prepared by", cell: (r) => r.author }]} />
          {adding && (
            <Dialog title="New report" onClose={() => setAdding(false)}>
              <RecordForm submit="Start" onDone={() => setAdding(false)} initial={{ kind: kinds[0], month: `${now.getFullYear()}-${now.getMonth() + 1}` }}
                fields={[{ name: "kind", label: "Kind", type: "select", required: true, options: kinds.map((k) => [k, words(k)]) }, { name: "month", label: "Month", type: "select", required: true, options: months.map((d) => [`${d.getFullYear()}-${d.getMonth() + 1}`, d.toLocaleDateString("en-IN", { month: "long", year: "numeric" })]) }]}
                save={async (v) => { const [year, month] = String(v.month).split("-").map(Number); setOpen(await api.post<Report>(`/api/pma/projects/${id}/reports`, { kind: v.kind, year, month })); }} />
            </Dialog>
          )}
        </>
      )}</Load>
      {format && <ReportFormat id={id} onClose={() => setFormat(false)} />}
      {open && !adding && <ReportDialog report={open} onClose={() => setOpen(null)} />}
    </Section>
  );
}
