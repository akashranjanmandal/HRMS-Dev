"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/data";
import { SecretInput } from "./SecretInput";
import { Problem } from "./ui";

export function ChangePassword({ onDone }: { onDone: () => void }) {
  const [now, setNow] = useState("");
  const [next, setNext] = useState("");
  const { busy, error, run } = useAction();
  async function send(e: FormEvent) {
    e.preventDefault();
    if (await run(() => api.post("/api/auth/change-password", { current_password: now, new_password: next }))) onDone();
  }
  return (
    <form onSubmit={send} className="grid gap-5">
      <div><label className="label" htmlFor="pw-now">Current password</label><SecretInput id="pw-now" autoComplete="current-password" required value={now} onChange={(e) => setNow(e.target.value)} /></div>
      <div>
        <label className="label" htmlFor="pw-next">New password</label>
        <SecretInput id="pw-next" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />
        <p className="text-sm mt-1" style={{ color: "var(--color-ink-soft)" }}>At least 8 characters, with letters and numbers.</p>
      </div>
      {error && <Problem message={error} />}
      <div><button className="btn btn-primary" disabled={busy}>{busy ? "Saving" : "Change password"}</button></div>
    </form>
  );
}
