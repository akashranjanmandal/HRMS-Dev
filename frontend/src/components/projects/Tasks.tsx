"use client";

import { useState } from "react";
import { type Project, STATUSES, type Task } from "@/lib/projects";
import { day, Dialog, Status, Table, Tabs, words } from "@/components/ui";
import { Bar } from "./Bar";
import { TaskDialog, TaskForm } from "./TaskDialog";

const Due = ({ t }: { t: Task }) => <span style={{ color: t.late ? "var(--color-bad)" : undefined }}>{t.due_date ? day(t.due_date) : "No date"}{t.late && ", late"}</span>;

/** What it is part of, and whether it matters more than usual. */
const Mark = ({ t, all }: { t: Task; all: Task[] }) => {
  const parent = all.find((x) => x.id === t.parent_id);
  return <>{t.priority === "high" && <span className="chip chip-warn ml-2">High</span>}{parent && <span className="block text-sm font-normal" style={{ color: "var(--color-ink-soft)" }}>Part of {parent.title}</span>}</>;
};

export function TaskTable({ tasks, onOpen, project }: { tasks: Task[]; onOpen: (t: Task) => void; project?: boolean }) {
  return (
    <Table rows={tasks} onOpen={onOpen} empty="No tasks." columns={[
      { head: "Task", cell: (t) => <>{t.title}<Mark t={t} all={tasks} /></> },
      project ? { head: "Project", cell: (t) => t.project } : { head: "Person", cell: (t) => t.assignee },
      { head: "Due", cell: (t) => <Due t={t} /> },
      { head: "Status", cell: (t) => <Status value={t.status} /> },
      { head: "Done", cell: (t) => <Bar value={t.percent} label={t.title} /> },
    ]} />
  );
}

function Board({ tasks, onOpen }: { tasks: Task[]; onOpen: (t: Task) => void }) {
  return (
    <div className="grid grid-flow-col auto-cols-[minmax(260px,1fr)] gap-5 overflow-x-auto pb-3">
      {STATUSES.map((s) => {
        const rows = tasks.filter((t) => t.status === s);
        return (
          <section key={s} aria-label={words(s)}>
            <h3 className="flex justify-between py-3 font-semibold" style={{ borderBottom: "2px solid var(--color-line)" }}><Status value={s} /> <span style={{ color: "var(--color-ink-soft)" }}>{rows.length}</span></h3>
            <div className="grid gap-3 pt-3">
              {rows.map((t) => (
                <button key={t.id} className="card text-left grid gap-2" style={{ padding: "0.9rem 1rem" }} onClick={() => onOpen(t)}>
                  <b className="font-semibold">{t.title}<Mark t={t} all={tasks} /></b>
                  <span className="flex flex-wrap justify-between gap-x-3 text-sm" style={{ color: "var(--color-ink-soft)" }}><span>{t.assignee}</span><Due t={t} /></span>
                  {t.percent > 0 && t.percent < 100 && <Bar value={t.percent} label={t.title} />}
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Timeline({ tasks, project, onOpen }: { tasks: Task[]; project: Project; onOpen: (t: Task) => void }) {
  const at = (d: string) => new Date(d + "T00:00").getTime() / 864e5;
  const rows = tasks.filter((t) => t.due_date).sort((a, b) => (a.start_date ?? a.due_date!).localeCompare(b.start_date ?? b.due_date!));
  if (!rows.length) return <p className="py-10" style={{ color: "var(--color-ink-soft)" }}>No tasks with a due date.</p>;
  const today = Date.now() / 864e5;
  const points = [...rows.flatMap((t) => [at(t.start_date ?? t.due_date!), at(t.due_date!) + 1]), ...project.milestones.map((m) => at(m.due_date))];
  const from = Math.min(...points), span = Math.max(...points) - from + 1;
  const x = (n: number) => `${((n - from) / span) * 100}%`;
  const months: [string, number][] = [];
  const cursor = new Date(from * 864e5); cursor.setDate(1); cursor.setHours(0, 0, 0, 0);
  for (; cursor.getTime() / 864e5 < from + span; cursor.setMonth(cursor.getMonth() + 1)) months.push([cursor.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }), Math.max(cursor.getTime() / 864e5, from)]);
  return (
    <div className="overflow-x-auto pt-3">
      <div className="min-w-[760px] grid grid-cols-[210px_1fr]">
        <span />
        <div className="relative h-8 text-sm" style={{ color: "var(--color-ink-soft)" }}>{months.map(([name, n], i) => <span key={name} className="absolute whitespace-nowrap" style={{ left: x(n), display: i === 0 && months[1] && (months[1][1] - n) / span < 0.08 ? "none" : undefined }}>{name}</span>)}</div>
        {rows.map((t) => {
          const start = at(t.start_date ?? t.due_date!);
          return (
            <button key={t.id} className="contents text-left" onClick={() => onOpen(t)} aria-label={`${t.title}, due ${day(t.due_date)}`}>
              <span className="py-2.5 pr-4 truncate text-sm font-semibold" style={{ borderTop: "1px solid var(--color-line)" }}>{t.title}</span>
              <span className="relative" style={{ borderTop: "1px solid var(--color-line)" }}>
                {today >= from && today <= from + span && <i className="absolute inset-y-0 w-px" style={{ left: x(today), background: "var(--color-bad)" }} />}
                <span className="absolute top-3 h-5 rounded overflow-hidden" style={{ left: x(start), width: `max(8px, ${((at(t.due_date!) + 1 - start) / span) * 100}%)`, background: t.late ? "var(--color-bad-tint)" : "var(--color-primary-tint)" }}>
                  <span className="block h-full" style={{ width: `${t.percent}%`, background: t.late ? "var(--color-bad)" : "var(--color-primary)" }} />
                </span>
              </span>
            </button>
          );
        })}
        {project.milestones.map((m) => (
          <div key={`m${m.id}`} className="contents">
            <span className="py-2.5 pr-4 truncate text-sm" style={{ borderTop: "1px solid var(--color-line)" }}>{m.name}</span>
            <span className="relative" style={{ borderTop: "1px solid var(--color-line)" }} title={`${m.name}, ${day(m.due_date)}`}><i className="absolute top-3.5 w-3.5 h-3.5 rotate-45 -ml-1.5" style={{ left: x(at(m.due_date)), background: m.done_on ? "var(--color-ok)" : m.late ? "var(--color-bad)" : "var(--color-ink)" }} /></span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Tasks({ project }: { project: Project }) {
  const [view, setView] = useState<"board" | "list" | "timeline">("board");
  const [open, setOpen] = useState<Task | null>(null);
  const [adding, setAdding] = useState(false);
  const tasks = project.task_list;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs label="View" value={view} onChange={setView} options={[["board", "Board"], ["list", "List"], ["timeline", "Timeline"]]} />
        {project.can.add_task && <button className="btn btn-primary" onClick={() => setAdding(true)}>Add task</button>}
      </div>
      {view === "board" ? <Board tasks={tasks} onOpen={setOpen} /> : view === "list" ? <TaskTable tasks={tasks} onOpen={setOpen} /> : <Timeline tasks={tasks} project={project} onOpen={setOpen} />}
      {open && <TaskDialog task={open} project={project} onClose={() => setOpen(null)} />}
      {adding && <Dialog title="Add task" onClose={() => setAdding(false)}><TaskForm project={project} onClose={() => setAdding(false)} /></Dialog>}
    </div>
  );
}
