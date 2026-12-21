"use client";

import { FormEvent, useState } from "react";
import { day, Dialog, Load, Page, plural, Problem, readable, SearchBox, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useAction, useData } from "@/lib/data";

interface Step { id: number; approver_name: string; action: string; remark: string }
interface Request { id: number; request_type: string; requested_by_name: string | null; summary: string; created_at: string; steps: Step[] }
const DID: Record<string, string> = { approve: "approved", reject: "rejected", return_for_correction: "sent back" };

export default function ApprovalsPage() {
  const waiting = useData<Request[]>("/api/approvals");
  const [q, setQ] = useState("");
  const [saying, setSaying] = useState<{ request: Request; action: "reject" | "return_for_correction" } | null>(null);
  const [current, setCurrent] = useState(0);
  const { busy, error, run } = useAction();

  const decide = (r: Request, action: string, remark = "") => {
    setCurrent(r.id);
    return run(() => api.post(`/api/approvals/${r.id}/decide`, { action, remark }));
  };
  const sendRemark = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (await decide(saying!.request, saying!.action, String(new FormData(e.currentTarget).get("remark")))) setSaying(null);
  };
  const rows = waiting.data?.filter((r) => `${r.requested_by_name} ${r.summary}`.toLowerCase().includes(q.toLowerCase())) ?? [];
  const kinds = [...new Set(rows.map((r) => r.request_type))];

  return (
    <Page title="Approvals" note={waiting.data && (waiting.data.length ? `${plural(waiting.data.length, "request")} waiting for you` : "Nothing waiting for you")} actions={!!waiting.data?.length && <SearchBox label="Find a request" value={q} onChange={setQ} />}>
      {error && !saying && <Problem message={error} />}
      <Load from={waiting}>
        {(all) => !all.length ? null : !rows.length ? <p className="py-6">No request matches your search.</p> : (
          <div className="grid gap-8 items-start grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))]">
            {kinds.map((kind) => {
              const inKind = rows.filter((r) => r.request_type === kind);
              return (
                <section key={kind}>
                  <h2 className="text-xl pb-3" style={{ borderBottom: "2px solid var(--color-ink)" }}>{words(kind)} <span className="font-normal" style={{ color: "var(--color-ink-soft)" }}>{inKind.length}</span></h2>
                  {inKind.map((r) => (
                    <article key={r.id} className="grid gap-3 py-5" style={{ borderBottom: "1px solid var(--color-line)" }}>
                      <div>
                        <p className="font-semibold">{r.requested_by_name ?? "HR"}</p>
                        <p>{readable(r.summary)}</p>
                        <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>Asked on {day(r.created_at)}</p>
                        {r.steps.map((s) => <p key={s.id} className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{DID[s.action]} by {s.approver_name}{s.remark && `: ${s.remark}`}</p>)}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button className="btn btn-primary" disabled={busy} onClick={() => decide(r, "approve")}>{busy && current === r.id ? "Saving" : "Approve"}</button>
                        <button className="btn btn-ghost" disabled={busy} onClick={() => setSaying({ request: r, action: "return_for_correction" })}>Send back</button>
                        <button className="btn btn-ghost" disabled={busy} style={{ color: "var(--color-bad)" }} onClick={() => setSaying({ request: r, action: "reject" })}>Reject</button>
                      </div>
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </Load>
      {saying && (
        <Dialog title={saying.action === "reject" ? "Reject this request" : "Send back for changes"} onClose={() => setSaying(null)}>
          <form className="grid gap-4" onSubmit={sendRemark}>
            <p>{saying.request.requested_by_name ?? "HR"}: {readable(saying.request.summary)}</p>
            <div><label className="label" htmlFor="remark">Tell them why</label><textarea id="remark" name="remark" className="input" style={{ height: "6rem", paddingBlock: ".75rem" }} required maxLength={2000} autoFocus /></div>
            {error && <Problem message={error} />}
            <div><button className="btn btn-primary" disabled={busy}>{busy ? "Sending" : saying.action === "reject" ? "Reject request" : "Send back"}</button></div>
          </form>
        </Dialog>
      )}
    </Page>
  );
}
