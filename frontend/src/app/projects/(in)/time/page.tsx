"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { Load, Page, Problem, Status } from "@/components/ui";
import { api } from "@/lib/api";
import { useAction, useData } from "@/lib/data";
import { addDays, type Entry, hours, iso, mondayOf, weekday, type WorkDay } from "@/lib/projects";

interface Week { week: string; status: string; remark: string; decided_by: string; entries: Entry[]; days: WorkDay[]; projects: { id: number; name: string }[]; tasks: { id: number; project_id: number; title: string }[] }
interface Line { key: string; day: string; project_id: number; task_id: number | null; hours: string; note: string }
const STATE: Record<string, string> = { leave: "Leave", off: "Day off", none: "No attendance" };

export default function TimePage() {
  const today = iso(new Date());
  const [week, setWeek] = useState(mondayOf(today));
  const sheet = useData<Week>(`/api/pma/timesheets/mine?week=${week}`);
  return (
    <Page title="My time" actions={
      <div className="flex items-center gap-1">
        <button className="w-11 h-11 grid place-items-center" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}><ChevronLeft /></button>
        <b className="tabular-nums text-center min-w-44">{weekday(week)} to {weekday(addDays(week, 6))}</b>
        <button className="w-11 h-11 grid place-items-center disabled:opacity-30" aria-label="Next week" disabled={week >= mondayOf(today)} onClick={() => setWeek(addDays(week, 7))}><ChevronRight /></button>
      </div>
    }>
      <Load from={sheet} rows={7}>{(s) => <Sheet key={week} s={s} today={today} />}</Load>
    </Page>
  );
}

function Sheet({ s, today }: { s: Week; today: string }) {
  const [draft, setDraft] = useState<Line[] | null>(null); // null until something was typed
  const { busy, error, run } = useAction();
  const open = s.status === "draft" || s.status === "returned";
  const lines: Line[] = draft ?? s.entries.map((e) => ({ key: `e${e.id}`, day: e.day, project_id: e.project_id, task_id: e.task_id, hours: String(e.hours), note: e.note }));
  const total = lines.reduce((sum, l) => sum + (Number(l.hours) || 0), 0);
  const change = (key: string, v: Partial<Line>) => setDraft(lines.map((l) => (l.key === key ? { ...l, ...v } : l)));
  const path = `/api/pma/timesheets/mine/${s.week}`;
  /** Saves what was typed, then does the next step. */
  const go = (then?: string) => run(async () => {
    if (draft) await api.put(path, draft.map(({ key: _key, ...l }) => ({ ...l, hours: Number(l.hours) })));
    if (then) await api.post(`${path}/${then}`);
    setDraft(null);
  });
  const names = new Map([...s.entries.map((e) => [e.project_id, e.project] as const), ...s.projects.map((p) => [p.id, p.name] as const)]);
  const tasks = new Map([...s.entries.filter((e) => e.task_id).map((e) => [e.task_id!, { id: e.task_id!, project_id: e.project_id, title: e.task ?? "Task" }] as const), ...s.tasks.map((t) => [t.id, t] as const)]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <Status value={s.status} /><b className="tabular-nums">{hours(total)}</b>
        {open && s.projects.length > 0 && (
          <div className="flex flex-wrap gap-3 sm:ml-auto">
            <button className="btn btn-ghost" disabled={busy} onClick={() => go("fill")}>Fill from attendance</button>
            {draft && <button className="btn btn-ghost" disabled={busy} onClick={() => go()}>Save</button>}
            <button className="btn btn-primary" disabled={busy || !total} onClick={() => go("submit")}>Send for approval</button>
          </div>
        )}
      </div>
      {s.remark && <Problem message={`${s.decided_by}: ${s.remark}`} />}
      {error && <Problem message={error} />}
      {!s.projects.length && <p style={{ color: "var(--color-ink-soft)" }}>You were not on a project this week.</p>}
      <div style={{ borderTop: "2px solid var(--color-ink)" }}>
        {s.days.map((d) => {
          const rows = lines.filter((l) => l.day === d.day);
          const canAdd = open && d.day <= today && d.state !== "leave" && s.projects.length > 0;
          return (
            <section key={d.day} aria-label={weekday(d.day)} className="grid lg:grid-cols-[170px_1fr] gap-x-6 gap-y-3 py-4" style={{ borderBottom: "1px solid var(--color-line)" }}>
              <div className="flex lg:block items-baseline gap-3">
                <b>{weekday(d.day)}</b>
                <span className="block text-sm" style={{ color: "var(--color-ink-soft)" }}>{d.state === "present" ? (d.hours ? `At work ${hours(d.hours)}` : "At work") : d.day <= today || d.state !== "none" ? STATE[d.state] : ""}</span>
              </div>
              <div className="grid gap-3 justify-items-start">
                {rows.map((l) => open ? (
                  <div key={l.key} className="w-full grid grid-cols-[1fr_1fr_44px] md:grid-cols-[1.2fr_1.2fr_100px_1.6fr_44px] gap-2">
                    <select className="input max-md:col-span-2" aria-label="Project" value={l.project_id} onChange={(e) => change(l.key, { project_id: +e.target.value, task_id: null })}>{[...names].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
                    <button className="w-11 h-12 grid place-items-center md:order-last" aria-label="Remove" onClick={() => setDraft(lines.filter((x) => x.key !== l.key))}><X size={19} /></button>
                    <select className="input" aria-label="Task" value={l.task_id ?? ""} onChange={(e) => change(l.key, { task_id: +e.target.value || null })}><option value="">No task</option>{[...tasks.values()].filter((t) => t.project_id === l.project_id).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
                    <input className="input" type="number" min={0.25} max={24} step={0.25} aria-label="Hours" placeholder="Hours" value={l.hours} onChange={(e) => change(l.key, { hours: e.target.value })} />
                    <input className="input max-md:col-span-3" aria-label="Note" placeholder="Note" maxLength={500} value={l.note} onChange={(e) => change(l.key, { note: e.target.value })} />
                  </div>
                ) : <p key={l.key} className="w-full flex flex-wrap gap-x-5"><b className="tabular-nums w-14">{hours(Number(l.hours))}</b><span>{names.get(l.project_id)}</span><span>{l.task_id && tasks.get(l.task_id)?.title}</span><span style={{ color: "var(--color-ink-soft)" }}>{l.note}</span></p>)}
                {canAdd && <button className="min-h-11 flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--color-primary)" }} onClick={() => setDraft([...lines, { key: crypto.randomUUID?.() ?? String(Math.random()), day: d.day, project_id: s.projects[0].id, task_id: null, hours: "", note: "" }])}><Plus size={17} /> Add time</button>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
