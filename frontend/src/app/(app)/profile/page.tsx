"use client";

import { useState } from "react";
import { ChangePassword } from "@/components/ChangePassword";
import { Person } from "@/components/Person";
import { Dialog, Page } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function ProfilePage() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  const button = <button className="btn btn-ghost" onClick={() => setOpen(true)}>{changed ? "Password changed" : "Change password"}</button>;
  return (
    <>
      {user!.employee_id ? <Person id={user!.employee_id} own actions={button} /> : <Page title="My profile" note={user!.email} actions={button}><p>This login is not linked to an employee record. An administrator can link it.</p></Page>}
      {open && <Dialog title="Change password" onClose={() => setOpen(false)}><ChangePassword onDone={() => { setOpen(false); setChanged(true); }} /></Dialog>}
    </>
  );
}
