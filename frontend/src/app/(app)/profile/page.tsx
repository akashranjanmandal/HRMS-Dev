"use client";

import { useState } from "react";
import { Announcements } from "@/components/Announcements";
import { ChangePassword } from "@/components/ChangePassword";
import { Policies } from "@/components/Documents";
import { Person } from "@/components/Person";
import { day, Dialog, Page, Problem, Section, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

export default function ProfilePage() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  const button = <button className="btn btn-ghost" onClick={() => setOpen(true)}>{changed ? "Password changed" : "Change password"}</button>;
  return (
    <div className="grid gap-8">
      <Announcements />
      <Policies />
      {!!user!.employee_id && <Orientation />}
      {user!.employee_id ? <Person id={user!.employee_id} own actions={button} /> : <Page title="My profile" note={user!.email} actions={button}><p>This login is not linked to an employee record. An administrator can link it.</p></Page>}
      {open && <Dialog title="Change password" onClose={() => setOpen(false)}><ChangePassword onDone={() => { setOpen(false); setChanged(true); }} /></Dialog>}
    </div>
  );
}

interface Invite { id: number; title: string; date: string | null; materials_url: string; attended: boolean; confirmed: boolean }
/** Hidden once every session is confirmed. */
function Orientation() {
  const list = useData<Invite[]>("/api/orientation/mine");
  const { busy, error, run } = useAction();
  const open = list.data?.filter((i) => !i.confirmed) ?? [];
  if (!open.length) return null;
  return (
    <Section title="Orientation">
      {error && <Problem message={error} />}
      <Table rows={open} empty="" columns={[
        { head: "Session", cell: (i) => (/^https?:\/\//.test(i.materials_url) ? <a className="underline" href={i.materials_url} target="_blank" rel="noreferrer">{i.title}</a> : i.title) }, { head: "Date", cell: (i) => day(i.date) },
        { head: "", end: true, cell: (i) => i.attended && <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api.put(`/api/orientation-attendance/${i.id}/confirm`))}>I attended</button> },
      ]} />
    </Section>
  );
}
