"use client";

import { useState } from "react";
import { Dialog, Field, Load, Problem, RecordForm, Section, Status, Table, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useAction, useData } from "@/lib/data";
import type { Role } from "./Roles";

// ---------------------------------------------------------------- approval steps
interface Flow { id: number; request_type: string; name: string; levels: { label: string; approver_kind: string; approver_role_code: string | null; approver_user_id: number | null }[] }
const NEEDS: Record<string, string> = { leave: "leave:approve", attendance_regularisation: "attendance:approve", asset_issue: "asset:approve", asset_return: "asset:approve", recruitment_vacancy: "recruitment:approve", recruitment_selection: "recruitment:approve" };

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
  const now = flow.levels.map((l) => l.approver_role_code ?? "");
  const [steps, setSteps] = useState(now);
  const { busy, error, run } = useAction();
  const changed = steps.join() !== now.join();
  const cannot = steps.map((code) => roles.find((r) => r.code === code)).filter((r) => r && r.code !== "admin" && !r.permissions.includes(NEEDS[flow.request_type]));
  const save = () => run(() => api.put(`/api/workflows/${flow.request_type}`, { name: flow.name, levels: steps.map((code) => ({ label: roles.find((r) => r.code === code)?.name, approver_kind: "role", approver_role_code: code })) }));
  return (
    <div className="grid lg:grid-cols-[14rem_1fr] gap-4 py-5" style={{ borderBottom: "1px solid var(--color-line)" }}>
      <h3 className="font-semibold pt-2">{words(flow.request_type)}</h3>
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {steps.map((code, i) => (
            <span key={i} className="inline-flex items-center gap-2">
              {i > 0 && <span>then</span>}
              <select className="input w-auto" aria-label={`Step ${i + 1}`} value={code} onChange={(e) => setSteps(steps.map((s, n) => (n === i ? e.target.value : s)))}>{!code && <option value="">Choose</option>}{roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select>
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
interface Site { id: number; name: string; kind: string; division_id: number | null; address: string; geofence: { shape: string; center_lat: number; center_lng: number; radius_m: number } | null }
interface LeaveKind { id: number; name: string; annual_entitlement_days: number; carry_forward_allowed: boolean; max_carry_forward_days: number; requires_approval: boolean; is_active: boolean }

export function Company() {
  const divisions = useData<Division[]>("/api/divisions");
  const projects = useData<Project[]>("/api/projects");
  const sites = useData<Site[]>("/api/sites");
  const kinds = useData<LeaveKind[]>("/api/leave/types");
  const [open, setOpen] = useState<{ what: "division" | "project" | "site" | "leave"; row?: Division | Project | Site | LeaveKind } | null>(null);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const locate = useAction();
  const close = () => { setOpen(null); setHere(null); };
  const where = (id: number | null) => divisions.data?.find((d) => d.id === id)?.name ?? "Shared";
  const inDivision = (required: boolean): Field => ({ name: "division_id", label: "Division", type: "select", required, options: (divisions.data ?? []).map((d) => [String(d.id), d.name]) });
  const add = (what: NonNullable<typeof open>["what"], text: string) => <button className="btn btn-ghost" onClick={() => setOpen({ what })}>{text}</button>;
  const send = (path: string, id: number | undefined, body: unknown) => (id ? api.put(`${path}/${id}`, body) : api.post(path, body));
  const row = open?.row;
  const site = open?.what === "site" ? (row as Site | undefined) : undefined;

  return (
    <div className="grid gap-10">
      <Section title="Offices and field sites" actions={add("site", "Add site")}>
        <Load from={sites} rows={3}>{(rows) => <Table rows={rows} empty="No sites yet." onOpen={(r) => setOpen({ what: "site", row: r })} columns={[{ head: "Site", cell: (r) => r.name }, { head: "Kind", cell: (r) => words(r.kind) }, { head: "Division", cell: (r) => where(r.division_id) }, { head: "Check-in area", cell: (r) => (r.geofence?.shape === "circle" ? `${r.geofence.radius_m} m around the centre` : r.geofence ? "Drawn area" : "Not set") }]} />}</Load>
      </Section>
      <div className="grid xl:grid-cols-2 gap-10 items-start">
        <Section title="Divisions" actions={add("division", "Add division")}><Load from={divisions} rows={3}>{(rows) => <Table rows={rows} empty="No divisions yet." onOpen={(r) => setOpen({ what: "division", row: r })} columns={[{ head: "Name", cell: (r) => r.name }, { head: "Short code", cell: (r) => r.code }]} />}</Load></Section>
        <Section title="Projects" actions={add("project", "Add project")}><Load from={projects} rows={3}>{(rows) => <Table rows={rows} empty="No projects yet." onOpen={(r) => setOpen({ what: "project", row: r })} columns={[{ head: "Name", cell: (r) => r.name }, { head: "Division", cell: (r) => where(r.division_id) }, { head: "Client", cell: (r) => r.donor || "None" }]} />}</Load></Section>
      </div>
      <Section title="Leave types" actions={add("leave", "Add leave type")}>
        <Load from={kinds} rows={3}>{(rows) => <Table rows={rows} empty="No leave types yet." onOpen={(r) => setOpen({ what: "leave", row: r })} columns={[{ head: "Type", cell: (r) => r.name }, { head: "Days a year", cell: (r) => r.annual_entitlement_days, end: true }, { head: "Approval", cell: (r) => (r.requires_approval ? "Needed" : "Not needed") }, { head: "Status", cell: () => <Status value="active" /> }]} />}</Load>
      </Section>

      {open?.what === "division" && <Dialog title={row ? "Edit division" : "Add division"} onClose={close}><RecordForm submit="Save" onDone={close} initial={row as unknown as Record<string, unknown>} fields={[{ name: "name", label: "Name", required: true, wide: true }, ...(row ? [] : [{ name: "code", label: "Short code", required: true, hint: "Used in employee codes, for example IOT." }])]} save={(v) => send("/api/divisions", row?.id, row ? v : { ...v, code: String(v.code).toUpperCase() })} /></Dialog>}
      {open?.what === "project" && <Dialog title={row ? "Edit project" : "Add project"} onClose={close}><RecordForm submit="Save" onDone={close} initial={row as unknown as Record<string, unknown>} fields={[{ name: "name", label: "Name", required: true, wide: true }, ...(row ? [] : [{ name: "code", label: "Short code", required: true }, inDivision(true)]), { name: "donor", label: "Client" }]} save={(v) => send("/api/projects", row?.id, row ? v : { ...v, division_id: Number(v.division_id) })} /></Dialog>}
      {open?.what === "leave" && <Dialog title={row ? "Edit leave type" : "Add leave type"} onClose={close}><RecordForm submit="Save" onDone={close} initial={(row as unknown as Record<string, unknown>) ?? { requires_approval: true }} fields={[{ name: "name", label: "Name", required: true }, { name: "annual_entitlement_days", label: "Days a year", type: "number", min: 0, required: true }, { name: "requires_approval", label: "Needs approval", type: "checkbox", wide: true }]} save={(v) => send("/api/leave/types", row?.id, { ...(row ?? {}), ...v })} /></Dialog>}
      {open?.what === "site" && (
        <Dialog wide title={row ? "Edit site" : "Add site"} onClose={close}>
          <div className="grid gap-5">
            <div className="flex flex-wrap items-center gap-3"><button className="btn btn-ghost" disabled={locate.busy} onClick={() => locate.run(async () => { const { locate: find } = await import("@/lib/field"); const p = await find(30_000); setHere({ lat: p.lat!, lng: p.lng! }); })}>{locate.busy ? "Finding you" : "Use where I am now as the centre"}</button></div>
            {locate.error && <Problem message={locate.error} />}
            <RecordForm key={here ? `${here.lat}` : "form"} submit="Save site" onDone={close}
              initial={{ kind: "office", ...site, lat: here?.lat ?? site?.geofence?.center_lat, lng: here?.lng ?? site?.geofence?.center_lng, radius: site?.geofence?.radius_m ?? 200 }}
              fields={[{ name: "name", label: "Name", required: true }, ...(site ? [] : [{ name: "kind", label: "Kind", type: "select" as const, required: true, options: [["office", "Office"], ["field", "Field"]] as [string, string][] }]), inDivision(false), { name: "address", label: "Address" }, { name: "lat", label: "Latitude", type: "number", min: -90, max: 90, required: true }, { name: "lng", label: "Longitude", type: "number", min: -180, max: 180, required: true }, { name: "radius", label: "Radius in metres", type: "number", min: 20, max: 50000, required: true }]}
              save={({ lat, lng, radius, ...v }) => send("/api/sites", site?.id, { ...v, division_id: v.division_id ? Number(v.division_id) : null, geofence: { shape: "circle", center_lat: lat, center_lng: lng, radius_m: radius } })} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
