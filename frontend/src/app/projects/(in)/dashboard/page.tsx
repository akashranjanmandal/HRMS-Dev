"use client";

import Link from "next/link";
import { Bar } from "@/components/projects/Bar";
import { Level } from "@/components/projects/Risks";
import { day, Figures, Load, Page, Section, Table, words } from "@/components/ui";
import { useData } from "@/lib/data";
import { hours, type Milestone, type Risk, weekday } from "@/lib/projects";

interface Of { project_id: number; project: string }
interface Dashboard {
  active: number; projects: number; done: number; pending: number; late: number; hours: number; finished: number; week: string; timesheets: Record<string, number>;
  divisions: { id: number; name: string | null; projects: number; progress: number; late: number; hours: number }[];
  late_tasks: (Of & { id: number; title: string; person: string; due_date: string; reason: string })[];
  milestones: (Of & Milestone)[];
  risks: (Of & Risk)[];
}
const ProjectLink = ({ x }: { x: Of }) => <Link className="font-semibold hover:underline" href={`/projects/view?id=${x.project_id}`}>{x.project}</Link>;

export default function DashboardPage() {
  const data = useData<Dashboard>("/api/pma/dashboard");
  return (
    <Page title="Dashboard">
      <Load from={data}>{(d) => (
        <div className="grid gap-10">
          <Figures items={[["Active projects", `${d.active} of ${d.projects}`], ["Tasks done", d.done], ["Tasks pending", d.pending], ["Late", <span key="l" style={{ color: d.late ? "var(--color-bad)" : undefined }}>{d.late}</span>], ["Finished this month", d.finished], ["Time this month", hours(d.hours)]]} />
          <Section title="Divisions"><Table rows={d.divisions} empty="No projects." columns={[
            { head: "Division", cell: (x) => x.name }, { head: "Projects", end: true, cell: (x) => x.projects }, { head: "Progress", cell: (x) => <Bar value={x.progress} label={x.name ?? "Division"} /> }, { head: "Late", end: true, cell: (x) => x.late }, { head: "Time this month", end: true, cell: (x) => hours(x.hours) },
          ]} /></Section>
          <Section title="Late tasks"><Table rows={d.late_tasks} empty="Nothing is late." columns={[
            { head: "Project", cell: (x) => <ProjectLink x={x} /> }, { head: "Task", cell: (x) => x.title }, { head: "Person", cell: (x) => x.person }, { head: "Due", cell: (x) => day(x.due_date) }, { head: "Reason", cell: (x) => x.reason || "Not given" },
          ]} /></Section>
          <div className="grid xl:grid-cols-2 gap-10 items-start">
            <Section title="Next milestones and deliverables"><Table rows={d.milestones} empty="Nothing in the next 60 days." columns={[
              { head: "Project", cell: (x) => <ProjectLink x={x} /> }, { head: "Name", cell: (x) => x.name }, { head: "Kind", cell: (x) => words(x.kind) }, { head: "Due", cell: (x) => <span style={{ color: x.late ? "var(--color-bad)" : undefined }}>{day(x.due_date)}</span> },
            ]} /></Section>
            <Section title="Open risks and issues"><Table rows={d.risks} empty="None." columns={[
              { head: "Project", cell: (x) => <ProjectLink x={x} /> }, { head: "Title", cell: (x) => x.title }, { head: "Level", cell: (x) => <Level value={x.level} /> },
            ]} /></Section>
          </div>
          <Section title={`Timesheets, week of ${weekday(d.week)}`}>
            <div className="pt-5"><Figures items={["approved", "submitted", "returned", "draft", "not_started"].map((s) => [words(s), d.timesheets[s]])} /></div>
          </Section>
        </div>
      )}</Load>
    </Page>
  );
}
