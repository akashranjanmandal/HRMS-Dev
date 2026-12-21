"use client";

import { useState } from "react";
import { Confirm, day, Dialog, Load, Pick, plural, Problem, RecordForm, Section, Table } from "@/components/ui";
import { api, downloadFile } from "@/lib/api";
import { useAction, useData } from "@/lib/data";

interface Settings { weekly_off: number[]; review_parameters: { name: string; weight: number }[]; review_scale: string[] }
interface Holiday { id: number; day: string; name: string }
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function Calendar() {
  const settings = useData<Settings>("/api/settings");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const holidays = useData<Holiday[]>(`/api/holidays?year=${year}`);
  const [adding, setAdding] = useState(false);
  const { busy, error, run } = useAction();
  const now = new Date().getFullYear();
  return (
    <div className="grid gap-10">
      {error && <Problem message={error} />}
      <Section title="Weekly days off">
        <Load from={settings} rows={1}>{(s) => (
          <div className="flex flex-wrap gap-x-6 gap-y-2 pt-4">
            {DAYS.map((name, d) => <label key={d} className="flex items-center gap-2 min-h-11"><input type="checkbox" className="w-5 h-5" disabled={busy} checked={s.weekly_off.includes(d)} onChange={(e) => run(() => api.put("/api/settings", { ...s, weekly_off: e.target.checked ? [...s.weekly_off, d] : s.weekly_off.filter((x) => x !== d) }))} />{name}</label>)}
          </div>
        )}</Load>
      </Section>
      <Section title="Holidays" actions={<><Pick label="Year" value={year} onChange={setYear} options={[now - 1, now, now + 1].map((y) => [String(y), String(y)])} /><button className="btn btn-ghost" onClick={() => setAdding(true)}>Add holiday</button></>}>
        <Load from={holidays} rows={3}>{(rows) => <Table rows={rows} empty="No holidays this year." columns={[{ head: "Day", cell: (h) => day(h.day) }, { head: "Holiday", cell: (h) => h.name }, { head: "", end: true, cell: (h) => <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => api.del(`/api/holidays/${h.id}`))}>Remove</button> }]} />}</Load>
      </Section>
      {adding && <Dialog title="Add holiday" onClose={() => setAdding(false)}><RecordForm submit="Save" onDone={() => setAdding(false)} fields={[{ name: "day", label: "Day", type: "date", required: true }, { name: "name", label: "Name", required: true }]} save={(v) => api.post("/api/holidays", v)} /></Dialog>}
    </div>
  );
}

export function ReviewSetup() {
  const settings = useData<Settings>("/api/settings");
  return <Load from={settings}>{(s) => <ReviewForm key={JSON.stringify(s)} now={s} />}</Load>;
}

function ReviewForm({ now }: { now: Settings }) {
  const [measures, setMeasures] = useState(now.review_parameters);
  const [scale, setScale] = useState(now.review_scale);
  const { busy, error, run } = useAction();
  const swap = <T,>(list: T[], i: number, v: T) => list.map((x, n) => (n === i ? v : x));
  const drop = <T,>(list: T[], i: number) => list.filter((_, n) => n !== i);
  return (
    <form className="grid gap-10" onSubmit={(e) => { e.preventDefault(); run(() => api.put("/api/settings", { ...now, review_parameters: measures, review_scale: scale })); }}>
      <div className="grid xl:grid-cols-2 gap-10 items-start">
        <Section title="What people are rated on">
          <div className="grid gap-3 pt-4">
            {measures.map((m, i) => (
              <div key={i} className="flex items-center gap-3">
                <input className="input min-w-0 flex-1" aria-label={`Measure ${i + 1}`} required maxLength={120} value={m.name} onChange={(e) => setMeasures(swap(measures, i, { ...m, name: e.target.value }))} />
                <input className="input" style={{ width: "6rem", flex: "none" }} type="number" min={1} max={100} required aria-label={`Weight of measure ${i + 1}`} value={m.weight || ""} onChange={(e) => setMeasures(swap(measures, i, { ...m, weight: Number(e.target.value) }))} />
                <button type="button" className="underline text-sm" onClick={() => setMeasures(drop(measures, i))}>Remove</button>
              </div>
            ))}
            {measures.length < 20 && <div><button type="button" className="btn btn-ghost" onClick={() => setMeasures([...measures, { name: "", weight: 10 }])}>Add measure</button></div>}
            <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>A bigger number counts for more.</p>
          </div>
        </Section>
        <Section title="Rating scale">
          <div className="grid gap-3 pt-4">
            {scale.map((text, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-6 text-right tabular-nums">{i + 1}</span>
                <input className="input min-w-0 flex-1" aria-label={`Name of rating ${i + 1}`} required maxLength={60} value={text} onChange={(e) => setScale(swap(scale, i, e.target.value))} />
                {scale.length > 2 && <button type="button" className="underline text-sm" onClick={() => setScale(drop(scale, i))}>Remove</button>}
              </div>
            ))}
            {scale.length < 10 && <div><button type="button" className="btn btn-ghost" onClick={() => setScale([...scale, ""])}>Add rating</button></div>}
          </div>
        </Section>
      </div>
      {error && <Problem message={error} />}
      <div className="flex flex-wrap items-center gap-4"><button className="btn btn-primary" disabled={busy}>{busy ? "Saving" : "Save"}</button><span>Used from the next review round.</span></div>
    </form>
  );
}

interface Result { rows: number; ready: number; saved: boolean; problems: { row: number; column: string; problem: string }[] }
const KINDS: [string, string][] = [["employees", "Employees"], ["salaries", "Salaries"], ["leave_balances", "Leave balances"], ["assets", "Assets"], ["projects", "Projects"], ["tasks", "Project tasks"]];

export function Import() {
  const [kind, setKind] = useState("employees");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [round, setRound] = useState(0);
  const { busy, error, run } = useAction();
  const pick = (k: string) => { setKind(k); setFile(null); setResult(null); setRound(round + 1); };
  const send = (save: boolean) => run(async () => setResult(await api.upload<Result>(`/api/import/${kind}?save=${save}`, { file })));
  return (
    <Section title="Import from Excel">
      <div className="grid gap-5 pt-5 justify-items-start">
        <div className="flex flex-wrap gap-3">
          <Pick label="What to import" value={kind} onChange={pick} options={KINDS} />
          <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => downloadFile(`/api/import/${kind}/template`))}>Download template</button>
        </div>
        <input key={round} className="input file max-w-md" type="file" accept=".xlsx" aria-label="Excel file" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }} />
        {error && <Problem message={error} />}
        {result && <p role="status" className="font-semibold">{result.saved ? `${plural(result.rows, "row")} imported.` : result.problems.length ? `${plural(result.problems.length, "problem")} in ${plural(result.rows, "row")}. Fix the file and check it again.` : `${plural(result.rows, "row")} ready.`}</p>}
        {!!result?.problems.length && <div className="w-full"><Table empty="" rows={result.problems.map((p, id) => ({ ...p, id }))} columns={[{ head: "Row", cell: (p) => p.row }, { head: "Column", cell: (p) => p.column }, { head: "Problem", cell: (p) => p.problem }]} /></div>}
        {file && !result?.saved && (result && !result.problems.length && result.rows > 0 ? <button className="btn btn-primary" disabled={busy} onClick={() => send(true)}>{busy ? "Importing" : "Import now"}</button> : <button className="btn btn-primary" disabled={busy} onClick={() => send(false)}>{busy ? "Checking" : "Check file"}</button>)}
      </div>
    </Section>
  );
}

interface Rule { key: string; label: string; months: number | null; due: number }
export function CleanUp() {
  const rules = useData<Rule[]>("/api/retention");
  return <Section title="Delete old data"><Load from={rules}>{(rows) => <Rules key={JSON.stringify(rows)} rows={rows} />}</Load></Section>;
}

function Rules({ rows }: { rows: Rule[] }) {
  const [months, setMonths] = useState<Record<string, number | null>>(() => Object.fromEntries(rows.map((r) => [r.key, r.months])));
  const [due, setDue] = useState<Record<string, number> | null>(null);
  const { busy, error, run } = useAction();
  const changed = rows.some((r) => r.months !== months[r.key]);
  const total = Object.values(due ?? {}).reduce((a, b) => a + b, 0);
  return (
    <div className="grid gap-5">
      <ul>{rows.map((r) => (
        <li key={r.key} className="flex flex-wrap items-center justify-between gap-3 py-3" style={{ borderBottom: "1px solid var(--color-line)" }}>
          <label htmlFor={r.key} className="flex-1 min-w-60">{r.label}</label>
          <span className="inline-flex items-center gap-2">after <input id={r.key} className="input" style={{ width: "6rem" }} type="number" min={1} max={240} placeholder="Never" value={months[r.key] ?? ""} onChange={(e) => setMonths({ ...months, [r.key]: e.target.value ? Number(e.target.value) : null })} /> months</span>
        </li>
      ))}</ul>
      <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>Leave a box empty to keep that data for ever.</p>
      {error && <Problem message={error} />}
      {changed && <div><button className="btn btn-primary" disabled={busy} onClick={() => run(async () => setDue(await api.post("/api/retention/check", { months })))}>Save</button></div>}
      {due && <Confirm title="Change clean-up" text={total ? `${plural(total, "record")} will be deleted for good at the next daily clean-up.` : "Nothing is old enough to be deleted yet. The check then runs every day."} yes="Save" work={() => api.put("/api/retention", { months })} onClose={() => setDue(null)} />}
    </div>
  );
}
