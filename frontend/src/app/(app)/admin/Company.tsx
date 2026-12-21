"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Area } from "@/components/AreaMap";
import { Dialog, Field, Load, Pick, Problem, RecordForm, Section, Table, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useAction, useData } from "@/lib/data";
import type { Role } from "./Roles";

const AreaMap = dynamic(() => import("@/components/AreaMap"), { ssr: false, loading: () => <div className="bone h-80" /> });

// ---------------------------------------------------------------- approval steps
interface Flow { id: number; request_type: string; name: string; levels: { label: string; approver_kind: string; approver_role_code: string | null; approver_user_id: number | null }[] }
const NEEDS: Record<string, string> = { leave: "leave:approve", attendance_regularisation: "attendance:approve", travel: "attendance:approve", asset_issue: "asset:approve", asset_return: "asset:approve", recruitment_vacancy: "recruitment:approve", recruitment_selection: "recruitment:approve", timesheet: "project:edit" };
const SUPERVISOR = "supervisor"; // a step for whoever the person reports to, or who leads the project

export function Steps() {
  const flows = useData<Flow[]>("/api/workflows");
  const roles = useData<Role[]>("/api/roles");
  return (
    <Section title="Who approves what">
      <Load from={flows}>{(all) => roles.data && all.filter((f) => f.request_type in NEEDS).map((f) => <FlowRow key={f.id} flow={f} roles={roles.data!} />)}</Load>
    </Section>
  );
}

function FlowRow({ flow, roles }: { flow: Flow; roles: Role[] }) {
  const now = flow.levels.map((l) => (l.approver_kind === SUPERVISOR ? SUPERVISOR : l.approver_role_code ?? ""));
  const [steps, setSteps] = useState(now);
  const { busy, error, run } = useAction();
  const changed = steps.join() !== now.join();
  const cannot = steps.map((code) => roles.find((r) => r.code === code)).filter((r) => r && r.code !== "admin" && !r.permissions.includes(NEEDS[flow.request_type]));
  const save = () => run(() => api.put(`/api/workflows/${flow.request_type}`, { name: flow.name, levels: steps.map((code) => code === SUPERVISOR ? { label: "Supervisor or project lead", approver_kind: SUPERVISOR } : ({ label: roles.find((r) => r.code === code)?.name, approver_kind: "role", approver_role_code: code })) }));
  return (
    <div className="grid lg:grid-cols-[14rem_1fr] gap-4 py-5" style={{ borderBottom: "1px solid var(--color-line)" }}>
      <h3 className="font-semibold pt-2">{words(flow.request_type)}</h3>
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {steps.map((code, i) => (
            <span key={i} className="inline-flex items-center gap-2">
              {i > 0 && <span>then</span>}
              <select className="input w-auto" aria-label={`Step ${i + 1}`} value={code} onChange={(e) => setSteps(steps.map((s, n) => (n === i ? e.target.value : s)))}>{!code && <option value="">Choose</option>}{flow.request_type === "timesheet" && <option value={SUPERVISOR}>Supervisor or project lead</option>}{roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select>
              {steps.length > 1 && <button className="underline text-sm" onClick={() => setSteps(steps.filter((_, n) => n !== i))}>Remove</button>}
            </span>
          ))}
          {steps.length < 4 && <button className="btn btn-ghost" onClick={() => setSteps([...steps, ""])}>Add step</button>}
          {changed && <button className="btn btn-primary" disabled={busy || steps.includes("")} onClick={save}>{busy ? "Saving" : "Save steps"}</button>}
        </div>
        {cannot.length > 0 && <p className="text-sm" style={{ color: "var(--color-warn)" }}>{[...new Set(cannot.map((r) => r!.name))].join(" and ")} can&rsquo;t approve this yet. Until you allow it under Roles and access, an administrator decides.</p>}
        {error && <Problem message={error} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- company setup
interface Division { id: number; name: string; code: string }
interface Project { id: number; name: string; code: string; division_id: number; donor: string }
interface Site { id: number; name: string; kind: string; division_id: number | null; address: string; geofence: Area | null }
interface LeaveKind { id: number; name: string; annual_entitlement_days: number; carry_forward_allowed: boolean; max_carry_forward_days: number; requires_approval: boolean; is_active: boolean; monthly_credit: boolean; is_paid: boolean; max_days_per_request: number; min_service_months: number }

export function Company() {
  const divisions = useData<Division[]>("/api/divisions");
  const projects = useData<Project[]>("/api/projects");
  const sites = useData<Site[]>("/api/sites");
  const kinds = useData<LeaveKind[]>("/api/leave/types");
  const [open, setOpen] = useState<{ what: "division" | "project" | "site" | "leave"; row?: Division | Project | Site | LeaveKind } | null>(null);
  const close = () => setOpen(null);
  const where = (id: number | null) => divisions.data?.find((d) => d.id === id)?.name ?? "Shared";
  const inDivision = (required: boolean): Field => ({ name: "division_id", label: "Division", type: "select", required, options: (divisions.data ?? []).map((d) => [String(d.id), d.name]) });
  const add = (what: NonNullable<typeof open>["what"], text: string) => <button className="btn btn-ghost" onClick={() => setOpen({ what })}>{text}</button>;
  const send = (path: string, id: number | undefined, body: unknown) => (id ? api.put(`${path}/${id}`, body) : api.post(path, body));
  const row = open?.row;
  const site = open?.what === "site" ? (row as Site | undefined) : undefined;

  return (
    <div className="grid gap-10">
      <Section title="Offices and field sites" actions={add("site", "Add site")}>
        <Load from={sites} rows={3}>{(rows) => <Table rows={rows} empty="No sites yet." onOpen={(r) => setOpen({ what: "site", row: r })} columns={[{ head: "Site", cell: (r) => r.name }, { head: "Kind", cell: (r) => words(r.kind) }, { head: "Division", cell: (r) => where(r.division_id) }, { head: "Check-in area", cell: (r) => (r.geofence?.shape === "circle" ? `${Math.round(r.geofence.radius_m ?? 0)} m around the centre` : r.geofence ? "Drawn area" : "Not set") }]} />}</Load>
      </Section>
      <div className="grid xl:grid-cols-2 gap-10 items-start">
        <Section title="Divisions" actions={add("division", "Add division")}><Load from={divisions} rows={3}>{(rows) => <Table rows={rows} empty="No divisions yet." onOpen={(r) => setOpen({ what: "division", row: r })} columns={[{ head: "Name", cell: (r) => r.name }, { head: "Short code", cell: (r) => r.code }]} />}</Load></Section>
        <Section title="Projects" actions={add("project", "Add project")}><Load from={projects} rows={3}>{(rows) => <Table rows={rows} empty="No projects yet." onOpen={(r) => setOpen({ what: "project", row: r })} columns={[{ head: "Name", cell: (r) => r.name }, { head: "Division", cell: (r) => where(r.division_id) }, { head: "Client", cell: (r) => r.donor || "None" }]} />}</Load></Section>
      </div>
      <Section title="Leave types" actions={add("leave", "Add leave type")}>
        <Load from={kinds} rows={3}>{(rows) => <Table rows={rows} empty="No leave types yet." onOpen={(r) => setOpen({ what: "leave", row: r })} columns={[{ head: "Type", cell: (r) => r.name }, { head: "Days a year", cell: (r) => r.annual_entitlement_days, end: true }, { head: "Approval", cell: (r) => (r.requires_approval ? "Needed" : "Not needed") }, { head: "Credited", cell: (r) => (r.monthly_credit ? "Each month" : "1 January") }, { head: "Carried over", cell: (r) => (r.carry_forward_allowed ? `Up to ${r.max_carry_forward_days}` : "No") }, { head: "Paid", cell: (r) => (r.is_paid ? "Yes" : "No") }]} />}</Load>
      </Section>

      {open?.what === "division" && <Dialog title={row ? "Edit division" : "Add division"} onClose={close}><RecordForm submit="Save" onDone={close} initial={row as unknown as Record<string, unknown>} fields={[{ name: "name", label: "Name", required: true, wide: true }, ...(row ? [] : [{ name: "code", label: "Short code", required: true, hint: "Used in employee codes, for example IOT." }])]} save={(v) => send("/api/divisions", row?.id, row ? v : { ...v, code: String(v.code).toUpperCase() })} /></Dialog>}
      {open?.what === "project" && <Dialog title={row ? "Edit project" : "Add project"} onClose={close}><RecordForm submit="Save" onDone={close} initial={row as unknown as Record<string, unknown>} fields={[{ name: "name", label: "Name", required: true, wide: true }, ...(row ? [] : [{ name: "code", label: "Short code", required: true }, inDivision(true)]), { name: "donor", label: "Client" }]} save={(v) => send("/api/projects", row?.id, row ? v : { ...v, division_id: Number(v.division_id) })} /></Dialog>}
      {open?.what === "leave" && <Dialog title={row ? "Edit leave type" : "Add leave type"} onClose={close}><RecordForm submit="Save" onDone={close} initial={(row as unknown as Record<string, unknown>) ?? { requires_approval: true, is_paid: true, max_carry_forward_days: 0, max_days_per_request: 0, min_service_months: 0 }} fields={[{ name: "name", label: "Name", required: true }, { name: "annual_entitlement_days", label: "Days a year", type: "number", min: 0, required: true }, { name: "max_carry_forward_days", label: "Most days carried to next year", type: "number", min: 0, required: true }, { name: "max_days_per_request", label: "Most days at a time, 0 for no limit", type: "number", min: 0, required: true }, { name: "min_service_months", label: "Months of service needed", type: "number", min: 0, max: 60, required: true },
        { name: "requires_approval", label: "Needs approval", type: "checkbox" }, { name: "is_paid", label: "Paid leave", type: "checkbox" }, { name: "monthly_credit", label: "Credit a twelfth each month", type: "checkbox" }]} save={(v) => send("/api/leave/types", row?.id, { ...(row ?? {}), ...v, carry_forward_allowed: Number(v.max_carry_forward_days) > 0 })} /></Dialog>}
      {open?.what === "site" && <SiteDialog site={site} fields={[{ name: "name", label: "Name", required: true }, ...(site ? [] : [{ name: "kind", label: "Kind", type: "select" as const, required: true, options: [["office", "Office"], ["field", "Field"]] as [string, string][] }]), inDivision(false), { name: "address", label: "Address" }]} onClose={close} />}
    </div>
  );
}

function SiteDialog({ site, fields, onClose }: { site?: Site; fields: Field[]; onClose: () => void }) {
  const [area, setArea] = useState<Area>(site?.geofence ?? { shape: "circle", radius_m: 200 });
  const { busy, error, run } = useAction();
  const points = area.points ?? [];
  const drawn = area.shape === "circle" ? area.center_lat != null && !!area.radius_m : points.length > 2;
  const here = () => run(async () => {
    const { locate } = await import("@/lib/field");
    const p = await locate(30_000);
    setArea({ ...area, center_lat: p.lat, center_lng: p.lng });
  });
  const number = (key: "center_lat" | "center_lng" | "radius_m", label: string, min: number, max: number) => (
    <div><label className="label" htmlFor={key}>{label}</label><input id={key} className="input" type="number" step="any" min={min} max={max} value={area[key] ?? ""} onChange={(e) => setArea({ ...area, [key]: e.target.value === "" ? null : Number(e.target.value) })} /></div>
  );
  return (
    <Dialog wide title={site ? "Edit site" : "Add site"} onClose={onClose}>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <Pick label="Shape of the check-in area" value={area.shape} onChange={(shape) => setArea({ ...area, shape: shape as Area["shape"] })} options={[["circle", "Circle"], ["polygon", "Drawn area"]]} />
          <button className="btn btn-ghost" disabled={busy} onClick={here}>{busy ? "Finding you" : "Use where I am"}</button>
          {area.shape === "polygon" && points.length > 0 && <><button className="btn btn-ghost" onClick={() => setArea({ ...area, points: points.slice(0, -1) })}>Undo corner</button><button className="btn btn-ghost" onClick={() => setArea({ ...area, points: [] })}>Start again</button></>}
        </div>
        {error && <Problem message={error} />}
        <div>
          <AreaMap area={area} onChange={setArea} />
          <p className="text-sm mt-1" style={{ color: "var(--color-ink-soft)" }}>{area.shape === "circle" ? "Tap the map to set the centre." : "Tap each corner of the area."}</p>
        </div>
        {area.shape === "circle" && <div className="grid sm:grid-cols-3 gap-5">{number("radius_m", "Radius in metres", 20, 50000)}{number("center_lat", "Latitude", -90, 90)}{number("center_lng", "Longitude", -180, 180)}</div>}
        <RecordForm submit="Save site" onDone={onClose} initial={{ kind: "office", ...site }} fields={fields} save={async (v) => {
          if (!drawn) throw new Error(area.shape === "circle" ? "Set the centre and radius first." : "Tap at least three corners first.");
          const geofence = area.shape === "circle" ? { shape: "circle", center_lat: area.center_lat, center_lng: area.center_lng, radius_m: area.radius_m } : { shape: "polygon", points };
          const body = { ...v, division_id: v.division_id ? Number(v.division_id) : null, geofence };
          return site ? api.put(`/api/sites/${site.id}`, body) : api.post("/api/sites", body);
        }} />
      </div>
    </Dialog>
  );
}
