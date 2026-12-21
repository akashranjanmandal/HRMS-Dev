"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/data";
import { Problem } from "@/components/ui";

/** Approve, or send back with a reason. */
export function Decide({ path, onDone }: { path: string; onDone: () => void }) {
  const [remark, setRemark] = useState("");
  const { busy, error, run } = useAction();
  const send = async (approve: boolean) => { if (await run(() => api.post(path, { approve, remark }))) onDone(); };
  return (
    <div className="grid gap-4">
      <div><label className="label" htmlFor="remark">Remark</label><input id="remark" className="input" maxLength={1000} value={remark} onChange={(e) => setRemark(e.target.value)} /></div>
      {error && <Problem message={error} />}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-primary" disabled={busy} onClick={() => send(true)}>Approve</button>
        <button className="btn btn-ghost" disabled={busy || !remark.trim()} onClick={() => send(false)}>Send back</button>
      </div>
    </div>
  );
}
