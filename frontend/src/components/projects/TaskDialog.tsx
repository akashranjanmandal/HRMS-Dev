"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/data";
import { iso, KINDS, STATUSES, type Project, type Task } from "@/lib/projects";
import { useAuth } from "@/lib/auth";
import { Files } from "./Files";
import { Confirm, day, Dialog, Facts, Problem, RecordForm, words } from "@/components/ui";

const num = (v: unknown) => (v ? Number(v) : null);

/** Planners choose the person; everyone else adds tasks for themselves. */
export function TaskForm({ project, task, parent, onClose }: { project: Project; task?: Task; parent?: number; onClose: () => void }) {
  const { user } = useAuth();
  const people = new Map(project.team.filter((t) => project.can.plan || t.id === user!.employee_id).map((t) => [t.id, t.name]));
  const parents = project.task_list.filter((t) => !t.parent_id && t.id !== task?.id);
  if (task?.assignee_id) people.set(task.assignee_id, task.assignee); // may have left the team since
  return (
    <RecordForm
      submit={task ? "Save" : "Add task"} onDone={onClose} initial={{ kind: "general", priority: "normal", parent_id: parent, assignee_id: project.can.plan ? null : user!.employee_id, ...task }}
      fields={[
        { name: "title", label: "Task", required: true, wide: true },
        { name: "assignee_id", label: "Person", type: "select", required: !project.can.plan, options: [...people].map(([id, name]) => [String(id), name]) },
        { name: "milestone_id", label: "Milestone", type: "select", options: project.milestones.map((m) => [String(m.id), m.name]) },
        { name: "kind", label: "Type", type: "select", required: true, options: KINDS },
        { name: "priority", label: "Priority", type: "select", required: true, options: [["low", "Low"], ["normal", "Normal"], ["high", "High"]] },
        { name: "start_date", label: "Start", type: "date" },
        { name: "due_date", label: "Due", type: "date" },
        { name: "parent_id", label: "Part of", type: "select", options: parents.map((t) => [String(t.id), t.title]) },
        { name: "location", label: "Place" },
        { name: "output", label: "Deliverable", wide: true },
        { name: "notes", label: "Notes", type: "textarea" },
      ]}
      save={(v) => {
        const body = { ...v, assignee_id: num(v.assignee_id), milestone_id: num(v.milestone_id), parent_id: num(v.parent_id) };
        return task ? api.put(`/api/pma/tasks/${task.id}`, body) : api.post(`/api/pma/projects/${project.id}/tasks`, body);
      }}
    />
  );
}

/** One task: what it is, an update with time spent, and changes for whoever plans the project. */
export function TaskDialog({ task, project, onClose }: { task: Task; project?: Project; onClose: () => void }) {
  const plans = !!project?.can.plan;
  const [mode, setMode] = useState<"" | "edit" | "delete" | "sub">("");
  const [v, setV] = useState({ status: task.status, percent: task.percent, hours: "", day: iso(new Date()), note: "", reason: task.delay_reason });
  const { busy, error, run } = useAction();

  if (mode === "delete") return <Confirm title="Delete this task?" text={`${task.title} is removed from the plan. Time already recorded stays.`} yes="Delete" work={() => api.del(`/api/pma/tasks/${task.id}`)} onClose={onClose} />;
  const parts = project?.task_list.filter((t) => t.parent_id === task.id) ?? [];
  const setStatus = (status: string) => setV({ ...v, status, percent: status === "done" ? 100 : status === "todo" ? 0 : v.percent === 100 ? 90 : v.percent });

  return (
    <Dialog title={task.title} onClose={onClose}>
      {mode && project ? <TaskForm project={project} task={mode === "edit" ? task : undefined} parent={task.id} onClose={onClose} /> : (
        <div className="grid gap-6">
          {task.notes && <p className="whitespace-pre-line">{task.notes}</p>}
          <Facts items={[["Project", task.project], ["Person", task.assignee], ["Due", task.done_on ? `${day(task.due_date)}, finished ${day(task.done_on)}` : day(task.due_date)], ["Type", KINDS.find(([k]) => k === task.kind)?.[1]], ["Priority", words(task.priority)], ...([["Place", task.location], ["Deliverable", task.output], ["Last remark", task.remarks], ["Reason for delay", task.delay_reason]] as [string, string][]).filter(([, v]) => v)]} />
          {parts.length > 0 && <div><h3 className="font-semibold pb-1">Sub-tasks</h3>{parts.map((t) => <p key={t.id} className="flex justify-between gap-4 py-2" style={{ borderTop: "1px solid var(--color-line)" }}><span>{t.title}</span><span className="tabular-nums">{t.percent}%</span></p>)}</div>}
          {(task.mine || plans) && (
            <form className="grid sm:grid-cols-2 gap-5" onSubmit={async (e) => {
              e.preventDefault();
              if (await run(() => api.post(`/api/pma/tasks/${task.id}/progress`, { ...(!parts.length && { status: v.status, percent: v.percent }), note: v.note, ...(task.late && { delay_reason: v.reason }), ...(v.hours && { hours: Number(v.hours), day: v.day }) }))) onClose();
            }}>
              {!parts.length && <><div>
                <label className="label" htmlFor="t-status">Status</label>
                <select id="t-status" className="input" value={v.status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((s) => <option key={s} value={s}>{words(s)}</option>)}</select>
              </div>
              <div>
                <label className="label" htmlFor="t-percent">Done: {v.percent}%</label>
                <input id="t-percent" type="range" min={0} max={100} step={5} className="w-full h-12" style={{ accentColor: "var(--color-primary)" }} value={v.percent}
                  onChange={(e) => { const percent = +e.target.value; setV({ ...v, percent, status: percent === 100 ? "done" : v.status === "blocked" ? "blocked" : percent ? "doing" : "todo" }); }} />
              </div></>}
              {task.mine && <>
                <div><label className="label" htmlFor="t-hours">Hours worked <span className="font-normal">(optional)</span></label><input id="t-hours" type="number" min={0.25} max={24} step={0.25} className="input" value={v.hours} onChange={(e) => setV({ ...v, hours: e.target.value })} /></div>
                <div><label className="label" htmlFor="t-day">Day</label><input id="t-day" type="date" max={iso(new Date())} className="input" value={v.day} onChange={(e) => setV({ ...v, day: e.target.value })} /></div>
              </>}
              <div className="sm:col-span-2"><label className="label" htmlFor="t-note">Remark <span className="font-normal">(optional)</span></label><input id="t-note" className="input" maxLength={500} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></div>
              {task.late && <div className="sm:col-span-2"><label className="label" htmlFor="t-reason">Reason for delay</label><input id="t-reason" className="input" maxLength={500} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} /></div>}
              {error && <div className="sm:col-span-2"><Problem message={error} /></div>}
              <div className="sm:col-span-2 flex flex-wrap gap-3">
                <button className="btn btn-primary" disabled={busy}>{busy ? "Saving" : "Save"}</button>
                {plans && <><button type="button" className="btn btn-ghost" onClick={() => setMode("edit")}>Edit task</button>{!task.parent_id && <button type="button" className="btn btn-ghost" onClick={() => setMode("sub")}>Add sub-task</button>}<button type="button" className="btn btn-ghost" onClick={() => setMode("delete")}>Delete</button></>}
              </div>
            </form>
          )}
          <Files projectId={task.project_id} taskId={task.id} add={task.mine || plans} money={false} />
        </div>
      )}
    </Dialog>
  );
}
