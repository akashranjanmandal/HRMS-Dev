"use client";

import { useEffect, useState } from "react";
import { Dialog, Load, plural, Problem, RecordForm } from "@/components/ui";
import { api } from "@/lib/api";
import { useAction, useData } from "@/lib/data";

type Reach = "own" | "division" | "organisation";
interface Access { scope: Reach; permissions: string[] }
export interface Role extends Access { id: number; code: string; name: string; description: string; is_system: boolean; requires_mfa: boolean; user_count: number; suggested: Access | null }
interface Group { name: string; items: { code: string; label: string; needs: Reach }[] }
const REACH: [Reach, string][] = [["own", "Only their own"], ["division", "Their division"], ["organisation", "Everyone"]];
const rank = (r: Reach) => REACH.findIndex(([v]) => v === r);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function Roles() {
  const roles = useData<Role[]>("/api/roles");
  const groups = useData<Group[]>("/api/roles/access");
  const [id, setId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const list = roles.data?.filter((r) => r.code !== "admin");
  const role = list?.find((r) => r.id === id) ?? list?.[0];

  return (
    <Load from={roles} rows={7}>
      {() => (
        <div className="grid lg:grid-cols-[17rem_minmax(0,1fr)] gap-8 items-start">
          <div className="grid gap-3">
            <nav aria-label="Roles" className="max-lg:flex max-lg:overflow-x-auto max-lg:gap-2">
              {list!.map((r) => (
                <button key={r.id} aria-current={r.id === role?.id} onClick={() => setId(r.id)} className="block lg:w-full text-left px-4 py-3 max-lg:whitespace-nowrap max-lg:flex-none" style={{ borderRadius: "var(--radius)", background: r.id === role?.id ? "var(--color-primary-tint)" : undefined, color: r.id === role?.id ? "var(--color-primary)" : undefined }}>
                  <b className="font-semibold">{r.name}</b><span className="block text-sm" style={{ color: "var(--color-ink-soft)" }}>{plural(r.user_count, "person", "people")}</span>
                </button>
              ))}
            </nav>
            <button className="btn btn-ghost" onClick={() => setAdding(true)}>New role</button>
          </div>
          {role && groups.data && <Editor key={role.id} role={role} groups={groups.data} />}
          {adding && <Dialog title="New role" onClose={() => setAdding(false)}><RecordForm submit="Create role" onDone={() => setAdding(false)} fields={[{ name: "name", label: "Name", required: true, wide: true }, { name: "description", label: "What it is for", wide: true }]} save={async (v) => { const made = await api.post<Role>("/api/roles", { ...v, scope: "own", permissions: ["employee:view", "attendance:view", "attendance:create", "leave:view", "leave:create", "appraisal:view"] }); setId(made.id); }} /></Dialog>}
        </div>
      )}
    </Load>
  );
}

function Editor({ role, groups }: { role: Role; groups: Group[] }) {
  const [reach, setReach] = useState(role.scope);
  const [codes, setCodes] = useState(role.permissions);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const needs = Object.fromEntries(groups.flatMap((g) => g.items.map((i) => [i.code, i.needs])));
  const fits = (code: string, r = reach) => rank(needs[code]) <= rank(r);
  const changed = reach !== role.scope || !same(codes, role.permissions);

  useEffect(() => {
    if (changed) setSaved(false);
  }, [changed]);

  const pickReach = (r: Reach) => { setReach(r); setCodes(codes.filter((c) => fits(c, r))); };
  function toggle(code: string) {
    const view = `${code.split(":")[0]}:view`;
    if (!codes.includes(code)) setCodes([...new Set([...codes, code, ...(view in needs ? [view] : [])])]);
    else setCodes(codes.filter((c) => c !== code && !(code === view && c.startsWith(code.split(":")[0] + ":")))); // nothing works without seeing it
  }

  return (
    <div className="grid gap-8 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h2 className="text-2xl">{role.name}</h2>
        <div className="flex flex-wrap gap-3">
          {role.suggested && <button className="btn btn-ghost" onClick={() => { setReach(role.suggested!.scope); setCodes(role.suggested!.permissions); }}>Fill in usual access</button>}
          {!role.is_system && <button className="btn btn-ghost" style={{ color: "var(--color-bad)" }} disabled={busy} onClick={() => run(() => api.del(`/api/roles/${role.id}`))}>Delete role</button>}
        </div>
      </div>
      <fieldset>
        <legend className="font-semibold pb-3">Whose records can they see?</legend>
        <div className="grid md:grid-cols-3 gap-3">
          {REACH.map(([v, title]) => (
            <label key={v} className="flex gap-3 p-4 cursor-pointer" style={{ border: `2px solid var(--color-${reach === v ? "primary" : "line"})`, borderRadius: "var(--radius)", background: "var(--color-surface)" }}>
              <input type="radio" name="reach" className="mt-1.5" checked={reach === v} onChange={() => pickReach(v)} />
              <b className="font-semibold">{title}</b>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid xl:grid-cols-2 gap-x-12 gap-y-8 items-start">
        {groups.map((g) => (
          <fieldset key={g.name}>
            <legend className="text-lg font-semibold pb-2 w-full" style={{ borderBottom: "2px solid var(--color-ink)" }}>{g.name}</legend>
            {g.items.map((i) => (
              <label key={i.code} className="flex items-start gap-3 py-3" style={{ borderBottom: "1px solid var(--color-line)", opacity: fits(i.code) ? 1 : 0.55, cursor: fits(i.code) ? "pointer" : "default" }}>
                <input type="checkbox" className="w-5 h-5 mt-0.5 flex-none" disabled={!fits(i.code)} checked={codes.includes(i.code)} onChange={() => toggle(i.code)} />
                <span>{i.label}{!fits(i.code) && <span className="block text-sm">Needs {i.needs === "organisation" ? "everyone" : "their division"}</span>}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      {(changed || saved || error) && (
        <div className="fixed z-40 inset-x-4 lg:left-auto lg:right-8 bottom-24 lg:bottom-6 flex flex-wrap items-center gap-4 p-4 page-in" style={{ background: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: "var(--radius-lg)", boxShadow: "var(--shadow-card)" }}>
          {error ? <Problem message={error} /> : <span>{changed ? "Not saved yet" : "Saved."}</span>}
          {changed && <><button className="btn btn-primary" disabled={busy} onClick={async () => { if (await run(() => api.put(`/api/roles/${role.id}/access`, { scope: reach, permissions: codes }))) setSaved(true); }}>{busy ? "Saving" : "Save access"}</button><button className="btn btn-ghost" onClick={() => { setReach(role.scope); setCodes(role.permissions); }}>Undo</button></>}
        </div>
      )}
    </div>
  );
}
