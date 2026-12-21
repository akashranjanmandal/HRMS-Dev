"use client";

import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useAction } from "@/lib/data";
import { useSlow, WAKING } from "./Loader";

// ---------------------------------------------------------------- words
const WORDS: Record<string, string> = {
  todo: "To do", doing: "In progress", on_hold: "On hold", not_started: "Not started", submitted: "Sent",
  on_notice: "On notice", project_contract: "Project contract", it_equipment: "IT equipment", in_store: "In store", needs_repair: "Needs repair",
  pending_return_approval: "Return requested", pending_approval: "Waiting for approval", pending: "Waiting", supervisor_review: "With supervisor",
  division_head_review: "With division head", self_assessment: "Self assessment", returned: "Sent back", finalised: "Final", published: "Open",
  travel: "Travel", return_for_correction: "sent back", asset_issue: "Asset issue", recruitment_selection: "New hire", recruitment_vacancy: "Vacancy", attendance_regularisation: "Attendance",
};
export const words = (v: string) => WORDS[v] ?? v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, " ");
export const day = (iso: string | null | undefined) => (iso ? new Date(iso.length === 10 ? iso + "T00:00" : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Not set");
export const moment = (iso: string) => `${day(iso)}, ${time(iso)}`;
export const time = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "");
export const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
/** Text stored by the server ("2 day(s), 2027-01-08") in the wording used on screen. */
export const readable = (text: string) => text.replace(/\d{4}-\d{2}-\d{2}/g, (d) => day(d)).replace(/([\d.]+) (\w+)\(s\)/g, (_, n, one) => plural(+n, one));

const TONE: Record<string, string> = {
  active: "ok", present: "ok", approved: "ok", completed: "ok", published: "ok", finalised: "ok", issued: "ok", selected: "ok", done: "ok",
  pending: "warn", pending_approval: "warn", on_notice: "warn", pending_return_approval: "warn", returned: "warn", draft: "warn", needs_repair: "warn",
  blocked: "bad", submitted: "warn", on_hold: "warn",
  Verified: "ok", accepted: "ok", received: "ok", sent: "warn", absent: "bad", rejected: "bad", disposed: "bad",
};
/** Status as a coloured dot and a word. */
export function Status({ value }: { value: string }) {
  const tone = TONE[value];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <i className="w-2 h-2 rounded-full flex-none" style={{ background: tone ? `var(--color-${tone})` : "var(--color-ink-faint)" }} />
      {words(value)}
    </span>
  );
}

// ---------------------------------------------------------------- page parts
export function Page({ title, note, actions, children }: { title: string; note?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">{title}</h1>
          {note && <p className="mt-1" style={{ color: "var(--color-ink-soft)" }}>{note}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export function Section({ title, note, actions, children }: { title: string; note?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3" style={{ borderBottom: "2px solid var(--color-ink)" }}>
        <div>
          <h2 className="text-xl">{title}</h2>
          {note && <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{note}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** A few key numbers in one line, not a wall of boxes. */
export function Figures({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-4">
      {items.map(([label, value]) => (
        <div key={label}>
          <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
          <dt className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{label}</dt>
        </div>
      ))}
    </dl>
  );
}

export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-10">
      {items.map(([label, value]) => (
        <div key={label} className="py-3" style={{ borderBottom: "1px solid var(--color-line)" }}>
          <dt className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{label}</dt>
          <dd className="font-medium break-words whitespace-pre-line">{value || "Not added"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-6 overflow-x-auto" style={{ borderBottom: "1px solid var(--color-line)" }}>
      {options.map(([v, text]) => (
        <button key={v} role="tab" aria-selected={v === value} onClick={() => onChange(v)} className="tab">{text}</button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--color-ink-faint)" }} />
      <input className="input pl-10" type="search" placeholder={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Pick({ value, onChange, label, options }: { value: string; onChange: (v: string) => void; label: string; options: [string, string][] }) {
  return (
    <select className="input w-auto" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}

// ---------------------------------------------------------------- loading and failure
export function Skeleton({ rows = 5 }: { rows?: number }) {
  const slow = useSlow(true);
  return (
    <div role="status" aria-label="Loading">
      {slow && <p className="py-3 text-sm fade-in" style={{ color: "var(--color-ink-soft)" }}>{WAKING}</p>}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-6 py-4" style={{ borderBottom: "1px solid var(--color-line)" }}>
          <span className="bone h-4 flex-[2]" style={{ maxWidth: `${46 - (i % 3) * 9}%`, animationDelay: `${i * 90}ms` }} />
          <span className="bone h-4 flex-1 max-sm:hidden" style={{ animationDelay: `${i * 90 + 60}ms` }} />
          <span className="bone h-4 w-20" style={{ animationDelay: `${i * 90 + 120}ms` }} />
        </div>
      ))}
    </div>
  );
}

export function Problem({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" style={{ background: "var(--color-bad-tint)", color: "var(--color-bad)", borderRadius: "var(--radius)" }}>
      {message}
      {retry && <button className="font-semibold underline" onClick={retry}>Try again</button>}
    </div>
  );
}

interface Loaded<T> { data?: T; error?: string; loading: boolean; reload: () => void }
/** Shows the right thing for a useData result: placeholder, problem, or the content. */
export function Load<T>({ from, rows, children }: { from: Loaded<T>; rows?: number; children: (data: T) => ReactNode }) {
  return (
    <>
      {from.error && <div className="mt-3"><Problem message={from.data ? `${from.error} Showing the last copy.` : from.error} retry={from.reload} /></div>}
      {from.loading ? <Skeleton rows={rows} /> : from.data !== undefined && <div className="fade-in">{children(from.data)}</div>}
    </>
  );
}

// ---------------------------------------------------------------- table
export interface Column<T> { head: string; cell: (row: T) => ReactNode; end?: boolean }
export function Table<T extends { id: number }>({ rows, columns, empty, onOpen }: { rows: T[]; columns: Column<T>[]; empty: string; onOpen?: (row: T) => void }) {
  const [shown, setShown] = useState(50);
  if (!rows.length) return <p className="py-10" style={{ color: "var(--color-ink-soft)" }}>{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr>{columns.map((c) => <th key={c.head} className={`py-3 text-sm font-medium ${c.end ? "text-right" : "text-left"}`} style={{ color: "var(--color-ink-soft)" }}>{c.head}</th>)}</tr>
        </thead>
        <tbody>
          {rows.slice(0, shown).map((row) => (
            <tr key={row.id} style={{ borderTop: "1px solid var(--color-line)", cursor: onOpen && "pointer" }} onClick={onOpen && (() => onOpen(row))}>
              {columns.map((c, i) => (
                <td key={c.head} className={`py-3.5 ${c.end ? "text-right tabular-nums" : ""}`}>
                  {i === 0 && onOpen ? <button className="font-semibold text-left hover:underline" onClick={(e) => { e.stopPropagation(); onOpen(row); }}>{c.cell(row)}</button> : c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > shown && <button className="btn btn-ghost mt-4" onClick={() => setShown(shown + 100)}>Show more ({rows.length - shown} left)</button>}
    </div>
  );
}

/** A question before something that can't be taken back. */
export function Confirm({ title, text, yes, work, onClose }: { title: string; text: string; yes: string; work: () => Promise<unknown>; onClose: () => void }) {
  const { busy, error, run } = useAction();
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="grid gap-5">
        <p>{text}</p>
        {error && <Problem message={error} />}
        <div><button className="btn btn-primary" disabled={busy} onClick={async () => { if (await run(work)) onClose(); }}>{busy ? "Saving" : yes}</button></div>
      </div>
    </Dialog>
  );
}

// ---------------------------------------------------------------- dialog and forms
export function Dialog({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} className="sheet" style={{ width: `min(${wide ? 860 : 560}px, 100%)` }} onClose={onClose} onMouseDown={(e) => e.target === ref.current && onClose()}>
      <div className="flex items-center justify-between gap-4 px-6 py-4 sticky top-0 z-10" style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-line)" }}>
        <h2 className="text-xl">{title}</h2>
        <button className="w-11 h-11 -mr-2 grid place-items-center" onClick={onClose} aria-label="Close"><X size={21} /></button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  );
}

export interface Field {
  name: string;
  label: string;
  type?: "text" | "email" | "password" | "number" | "date" | "textarea" | "select" | "checkbox" | "file" | "datetime-local";
  accept?: string;
  options?: [string, string][];
  required?: boolean;
  wide?: boolean;
  hint?: string;
  min?: number;
  max?: number;
  step?: string;
}
export const FILE_TYPES = ".pdf,.jpg,.jpeg,.png,.docx,.xlsx";
type Values = Record<string, string | boolean>;

/** A form from a list of fields. Empty optional fields are sent as null. */
export function RecordForm({ fields, initial = {}, submit, onDone, save }: { fields: Field[]; initial?: Record<string, unknown>; submit: string; onDone: () => void; save: (v: Record<string, unknown>) => Promise<unknown> }) {
  const [values, setValues] = useState<Values>(() => Object.fromEntries(fields.map((f) => [f.name, f.type === "checkbox" ? !!initial[f.name] : String(initial[f.name] ?? "")])));
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const { busy, error, run } = useAction();

  async function send(e: FormEvent) {
    e.preventDefault();
    const out = Object.fromEntries(fields.map((f) => {
      if (f.type === "file") return [f.name, files[f.name] ?? null];
      const v = values[f.name];
      if (typeof v === "boolean") return [f.name, v];
      if (v.trim() === "") return [f.name, f.type === "number" || f.type === "date" || f.type === "select" ? null : ""];
      return [f.name, f.type === "number" ? Number(v) : v.trim()];
    }));
    if (await run(() => save(out))) onDone();
  }

  return (
    <form onSubmit={send} className="grid sm:grid-cols-2 gap-5">
      {fields.map((f) => {
        const id = `f-${f.name}`;
        const common = { id, required: f.required, value: values[f.name] as string, onChange: (e: { target: { value: string } }) => setValues({ ...values, [f.name]: e.target.value }) };
        return (
          <div key={f.name} className={f.wide || f.type === "textarea" ? "sm:col-span-2" : ""}>
            {f.type === "checkbox" ? (
              <label className="flex items-center gap-3 min-h-11"><input type="checkbox" className="w-5 h-5" checked={values[f.name] as boolean} onChange={(e) => setValues({ ...values, [f.name]: e.target.checked })} /> {f.label}</label>
            ) : (
              <>
                <label className="label" htmlFor={id}>{f.label}{!f.required && <span className="font-normal"> (optional)</span>}</label>
                {f.type === "select" ? (
                  <select className="input" {...common}><option value="">Choose</option>{f.options!.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                ) : f.type === "textarea" ? (
                  <textarea className="input" style={{ height: "7rem", paddingBlock: ".75rem" }} {...common} />
                ) : f.type === "file" ? (
                  <input className="input file" id={id} type="file" required={f.required} accept={f.accept ?? FILE_TYPES} onChange={(e) => setFiles({ ...files, [f.name]: e.target.files?.[0] ?? null })} />
                ) : (
                  <input className="input" type={f.type ?? "text"} min={f.min} max={f.max} step={f.step ?? (f.type === "number" ? "any" : undefined)} {...common} />
                )}
              </>
            )}
            {f.hint && <p className="text-sm mt-1" style={{ color: "var(--color-ink-soft)" }}>{f.hint}</p>}
          </div>
        );
      })}
      {error && <div className="sm:col-span-2"><Problem message={error} /></div>}
      <div className="sm:col-span-2"><button className="btn btn-primary" disabled={busy}>{busy ? "Saving" : submit}</button></div>
    </form>
  );
}
