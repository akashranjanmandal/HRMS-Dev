"use client";

import { FormEvent, useState } from "react";
import { Camera } from "@/components/Camera";
import { FieldActivity } from "@/components/FieldActivity";
import { can } from "@/components/nav";
import { day, Dialog, Load, Page, Pick, Problem, RecordForm, SearchBox, Section, Status, Table, time } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";
import { locate } from "@/lib/field";

interface Row { id: number; employee_name: string; work_date: string; site_name: string | null; check_in_at: string | null; check_out_at: string | null; status: string; field_duty_reason: string }
const today = () => new Date().toLocaleDateString("en-CA");

export default function AttendancePage() {
  const { user } = useAuth();
  const mineToo = !!user!.employee_id;
  const team = user!.scope !== "own" && can(user!, "attendance:approve");
  const now = useData<Row | null>(mineToo ? "/api/attendance/today" : null);
  const mine = useData<Row[]>(mineToo ? "/api/attendance/mine" : null);
  const [date, setDate] = useState(today);
  const register = useData<Row[]>(team ? `/api/attendance/register?for_date=${date}` : null);
  const [q, setQ] = useState("");
  const [camera, setCamera] = useState(false);
  const [away, setAway] = useState<Record<string, unknown> | null>(null); // outside every site: needs a reason
  const [fixing, setFixing] = useState(false);
  const action = useAction();

  const checkIn = (photo: string) => {
    setCamera(false);
    action.run(async () => {
      const body = { ...(await locate(30_000)), selfie_base64: photo };
      try {
        await api.post("/api/attendance/check-in", body);
      } catch (e) {
        if (e instanceof ApiError && e.status === 422) setAway(body);
        else throw e;
      }
    });
  };
  const sendReason = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const field_duty_reason = String(new FormData(e.currentTarget).get("reason"));
    if (await action.run(() => api.post("/api/attendance/check-in", { ...away, field_duty_reason }))) setAway(null);
  };
  const columns = [
    { head: "Date", cell: (r: Row) => day(r.work_date) }, { head: "In", cell: (r: Row) => time(r.check_in_at) || "None" }, { head: "Out", cell: (r: Row) => time(r.check_out_at) || "None" },
    { head: "Place", cell: (r: Row) => r.site_name ?? (r.field_duty_reason || "None") }, { head: "Status", cell: (r: Row) => <Status value={r.status} /> },
  ];

  return (
    <Page title="Attendance" actions={mineToo && can(user!, "attendance:create") && <button className="btn btn-ghost" onClick={() => setFixing(true)}>Correct a day</button>}>
      {mineToo && can(user!, "attendance:create") && (
        <Load from={now} rows={1}>
          {(t) => (
            <div className="flex flex-wrap items-center justify-between gap-5 p-6" style={{ background: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: "var(--radius-lg)" }}>
              <div>
                <p className="text-2xl font-semibold">{t?.check_out_at ? "Your day is finished" : t?.check_in_at ? "You are checked in" : t?.status === "on_leave" ? "You are on leave today" : "You haven't checked in today"}</p>
                <p style={{ color: "var(--color-ink-soft)" }}>{t?.check_in_at ? `In at ${time(t.check_in_at)}${t.check_out_at ? `, out at ${time(t.check_out_at)}` : ""}${t.site_name ? `, ${t.site_name}` : ""}${t.status === "pending_approval" ? ". Waiting for approval" : ""}` : ""}</p>
              </div>
              {!t?.check_in_at && <button className="btn btn-primary" disabled={action.busy} onClick={() => setCamera(true)}>{action.busy ? "Finding your location" : "Check in"}</button>}
              {t?.check_in_at && !t.check_out_at && <button className="btn btn-primary" disabled={action.busy} onClick={() => action.run(async () => api.post("/api/attendance/check-out", await locate(30_000)))}>{action.busy ? "Finding your location" : "Check out"}</button>}
              {action.error && !away && <div className="w-full"><Problem message={action.error} /></div>}
            </div>
          )}
        </Load>
      )}
      {team && (
        <Section title="Team register" actions={<><input type="date" aria-label="Date" className="input w-auto" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} /><SearchBox label="Find a person" value={q} onChange={setQ} /></>}>
          <Load from={register}>{(rows) => <>
            <p className="pt-4 text-sm" style={{ color: "var(--color-ink-soft)" }}>{rows.filter((r) => r.check_in_at).length} checked in, {rows.filter((r) => r.status === "on_leave").length} on leave, {rows.filter((r) => r.status === "pending_approval").length} waiting for approval</p>
            <Table rows={rows.filter((r) => r.employee_name.toLowerCase().includes(q.toLowerCase()))} empty="Nothing was recorded on this day." columns={[{ head: "Person", cell: (r) => <b className="font-semibold">{r.employee_name}</b> }, ...columns.slice(1)]} />
          </>}</Load>
        </Section>
      )}
      <Travel mine={mineToo} team={team} />
      <FieldActivity team={team} />
      {mineToo && <Section title="Your last 90 days"><Load from={mine}>{(rows) => <Table rows={rows} empty="No attendance yet." columns={columns} />}</Load></Section>}

      {camera && <Camera title="Take a selfie to check in" onClose={() => setCamera(false)} onPhoto={checkIn} />}
      {away && (
        <Dialog title="You are away from every site" onClose={() => setAway(null)}>
          <form className="grid gap-4" onSubmit={sendReason}>
            <p>This check-in needs approval.</p>
            <div><label className="label" htmlFor="reason">Reason</label><input id="reason" name="reason" className="input" required maxLength={500} autoFocus /></div>
            {action.error && <Problem message={action.error} />}
            <div><button className="btn btn-primary" disabled={action.busy}>{action.busy ? "Sending" : "Check in"}</button></div>
          </form>
        </Dialog>
      )}
      {fixing && <Dialog title="Correct a day" onClose={() => setFixing(false)}><RecordForm submit="Send for approval" onDone={() => setFixing(false)} fields={[{ name: "work_date", label: "Which day", type: "date", required: true }, { name: "reason", label: "What happened", type: "textarea", required: true }]} save={(v) => api.post("/api/attendance/regularise", v)} /></Dialog>}
    </Page>
  );
}

interface Trip { id: number; employee_name: string; place: string; purpose: string; transport: string; start_date: string; end_date: string; status: string }
function Travel({ mine, team }: { mine: boolean; team: boolean }) {
  const { user } = useAuth();
  const [all, setAll] = useState(!mine);
  const trips = useData<Trip[]>(`/api/attendance/travel?mine=${!all}`);
  const [adding, setAdding] = useState(false);
  return (
    <Section title="Travel" actions={<>
      {team && mine && <Pick label="Whose travel" value={all ? "team" : "mine"} onChange={(v) => setAll(v === "team")} options={[["mine", "Yours"], ["team", "Team"]]} />}
      {mine && can(user!, "attendance:create") && <button className="btn btn-ghost" onClick={() => setAdding(true)}>Add travel</button>}
    </>}>
      <Load from={trips} rows={2}>{(rows) => <Table rows={rows} empty="No travel recorded." columns={[
        ...(all ? [{ head: "Person", cell: (t: Trip) => t.employee_name }] : []), { head: "Place", cell: (t) => t.place }, { head: "Dates", cell: (t) => (t.start_date === t.end_date ? day(t.start_date) : `${day(t.start_date)} to ${day(t.end_date)}`) },
        { head: "Purpose", cell: (t) => t.purpose }, { head: "By", cell: (t) => t.transport || "Not added" }, { head: "Status", cell: (t) => <Status value={t.status} /> },
      ]} />}</Load>
      {adding && <Dialog title="Add travel" onClose={() => setAdding(false)}><RecordForm submit="Send for approval" onDone={() => setAdding(false)} fields={[{ name: "place", label: "Place", required: true }, { name: "transport", label: "Travelling by" }, { name: "start_date", label: "First day", type: "date", required: true }, { name: "end_date", label: "Last day", type: "date", required: true }, { name: "purpose", label: "Purpose", type: "textarea", required: true }]} save={(v) => api.post("/api/attendance/travel", v)} /></Dialog>}
    </Section>
  );
}
