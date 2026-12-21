"use client";

import { useState } from "react";
import { api, openFile } from "@/lib/api";
import { useAction, useData } from "@/lib/data";
import { Dialog, Facts, Load, moment, Problem, RecordForm, Table, words } from "./ui";

interface Interview { id: number; scheduled_at: string | null; interviewer_id: number | null; place: string; evaluation_notes: string; recommendation: string }
interface Candidate { id: number; full_name: string; email: string; phone: string; cover_note: string; stage: string; resume_file_id: number | null }
const ADVICE: [string, string][] = [["select", "Hire"], ["hold", "Hold"], ["reject", "Reject"]];

export function CandidateDialog({ candidate: c, edit, onClose }: { candidate: Candidate; edit: boolean; onClose: () => void }) {
  const interviews = useData<Interview[]>(`/api/candidates/${c.id}/interviews`);
  const people = useData<{ id: number; name: string }[]>(edit ? "/api/interviewers" : null);
  const [step, setStep] = useState<"" | "interview" | "email" | Interview>("");
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  const back = () => setStep("");
  const who = (id: number | null) => people.data?.find((p) => p.id === id)?.name ?? "Not set";
  return (
    <Dialog wide title={c.full_name} onClose={onClose}>
      <div className="grid gap-6">
        {error && <Problem message={error} />}
        {note && <p role="status">{note}</p>}
        {!step && <>
          <Facts items={[["Stage", words(c.stage)], ["Email", c.email], ["Phone", c.phone], ["Note", c.cover_note]]} />
          <div className="flex flex-wrap gap-3">
            {c.resume_file_id ? <button className="btn btn-primary" disabled={busy} onClick={() => run(() => openFile(`/api/candidates/${c.id}/resume`))}>Open resume</button> : <span className="self-center">No resume</span>}
            {edit && c.stage !== "selected" && <button className="btn btn-ghost" onClick={() => setStep("interview")}>Set an interview</button>}
            {edit && <button className="btn btn-ghost" onClick={() => setStep("email")}>Write an email</button>}
          </div>
          <div>
            <h3 className="font-semibold">Interviews</h3>
            <Load from={interviews} rows={2}>{(rows) => <Table rows={rows} empty="No interviews yet." columns={[
              { head: "When", cell: (i) => (i.scheduled_at ? moment(i.scheduled_at) : "Not set") }, { head: "Interviewer", cell: (i) => who(i.interviewer_id) }, { head: "Place", cell: (i) => i.place || "Not set" },
              { head: "Result", cell: (i) => (i.recommendation ? <span><b>{ADVICE.find(([k]) => k === i.recommendation)?.[1]}</b><span className="block text-sm">{i.evaluation_notes}</span></span> : edit ? <button className="btn btn-ghost" onClick={() => setStep(i)}>Add result</button> : "Not yet") },
            ]} />}</Load>
          </div>
        </>}
        {step === "interview" && <RecordForm submit="Save and invite" onDone={back} fields={[{ name: "scheduled_at", label: "When", type: "datetime-local", required: true }, { name: "interviewer_id", label: "Interviewer", type: "select", required: true, options: (people.data ?? []).map((p) => [String(p.id), p.name]) }, { name: "place", label: "Place or video link", wide: true }]} save={(v) => api.post(`/api/candidates/${c.id}/interviews`, { ...v, scheduled_at: new Date(String(v.scheduled_at)).toISOString(), interviewer_id: Number(v.interviewer_id) })} />}
        {step === "email" && <RecordForm submit="Send" onDone={back} fields={[{ name: "subject", label: "Subject", required: true, wide: true }, { name: "message", label: "Message", type: "textarea", required: true }]} save={async (v) => { const r = await api.post<{ sending: boolean }>(`/api/candidates/${c.id}/email`, v); setNote(r.sending ? "Email is on its way." : "Email is not switched on, so nothing was sent."); }} />}
        {typeof step === "object" && <RecordForm submit="Save result" onDone={back} fields={[{ name: "recommendation", label: "Result", type: "select", required: true, options: ADVICE, wide: true }, { name: "evaluation_notes", label: "Notes", type: "textarea", required: true }]} save={(v) => api.put(`/api/interviews/${step.id}/evaluate`, v)} />}
        {step && <button className="font-semibold underline justify-self-start" onClick={back}>Back</button>}
      </div>
    </Dialog>
  );
}
