"use client";

import { useState } from "react";
import { Decide } from "@/components/projects/Decide";
import { ReportDialog } from "@/components/projects/Reports";
import { Dialog, Load, Page, Section, Status, Table } from "@/components/ui";
import { useData } from "@/lib/data";
import { addDays, type Entry, hours, iso, mondayOf, type Report, weekday, type WorkDay } from "@/lib/projects";

interface Brief { id: number; name: string; week: string; status: string; hours: number }
interface Full extends Brief { remark: string; entries: Entry[]; days: WorkDay[]; can_decide: boolean }

export default function ApprovalsPage() {
  const sheets = useData<Brief[]>("/api/pma/timesheets/waiting");
  const reports = useData<Report[]>("/api/pma/reports/waiting");
  const [week, setWeek] = useState(addDays(mondayOf(iso(new Date())), -7));
  const team = useData<{ id: number; name: string; status: string; hours: number; sheet_id: number | null }[]>(`/api/pma/timesheets/team?week=${week}`);
  const [sheet, setSheet] = useState<number | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  return (
    <Page title="Approvals">
      <div className="grid xl:grid-cols-2 gap-10 items-start">
        <Section title="Timesheets"><Load from={sheets} rows={3}>{(rows) => <Table rows={rows} empty="Nothing is waiting." onOpen={(s) => setSheet(s.id)} columns={[{ head: "Name", cell: (s) => s.name }, { head: "Week", cell: (s) => weekday(s.week) }, { head: "Time", end: true, cell: (s) => hours(s.hours) }]} />}</Load></Section>
        <Section title="Reports"><Load from={reports} rows={3}>{(rows) => <Table rows={rows} empty="Nothing is waiting." onOpen={setReport} columns={[{ head: "Report", cell: (r) => r.title }, { head: "Project", cell: (r) => r.project }, { head: "Prepared by", cell: (r) => r.author }]} />}</Load></Section>
      </div>
      <Section title="Team timesheets" actions={<label className="flex items-center gap-3 text-sm">Week of <input type="date" className="input w-auto" value={week} max={iso(new Date())} onChange={(e) => e.target.value && setWeek(mondayOf(e.target.value))} /></label>}>
        <Load from={team}>{(rows) => <Table rows={rows} empty="No one." columns={[{ head: "Name", cell: (r) => r.sheet_id ? <button className="font-semibold hover:underline" onClick={() => setSheet(r.sheet_id)}>{r.name}</button> : r.name }, { head: "Status", cell: (r) => <Status value={r.status} /> }, { head: "Time", end: true, cell: (r) => hours(r.hours) }]} />}</Load>
      </Section>
      {sheet && <SheetDialog id={sheet} onClose={() => setSheet(null)} />}
      {report && <ReportDialog report={report} onClose={() => setReport(null)} />}
    </Page>
  );
}

function SheetDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const sheet = useData<Full>(`/api/pma/timesheets/${id}`);
  return (
    <Dialog title="Timesheet" wide onClose={onClose}>
      <Load from={sheet}>{(s) => (
        <div className="grid gap-6">
          <p className="flex flex-wrap gap-x-6"><b>{s.name}</b><span>Week of {weekday(s.week)}</span><span>{hours(s.hours)}</span><Status value={s.status} /></p>
          <div>
            {s.days.filter((d) => d.state === "present" || s.entries.some((e) => e.day === d.day)).map((d) => (
              <div key={d.day} className="grid sm:grid-cols-[170px_1fr] gap-x-6 gap-y-1 py-3" style={{ borderTop: "1px solid var(--color-line)" }}>
                <span><b>{weekday(d.day)}</b><span className="block text-sm" style={{ color: "var(--color-ink-soft)" }}>{d.state === "present" ? (d.hours ? `At work ${hours(d.hours)}` : "At work") : "No attendance"}</span></span>
                <span>{s.entries.filter((e) => e.day === d.day).map((e) => <span key={e.id} className="block"><b className="tabular-nums">{hours(e.hours)}</b> {[e.project, e.task, e.note].filter(Boolean).join(", ")}</span>)}</span>
              </div>
            ))}
          </div>
          {s.can_decide && <Decide path={`/api/pma/timesheets/${id}/decide`} onDone={onClose} />}
        </div>
      )}</Load>
    </Dialog>
  );
}
