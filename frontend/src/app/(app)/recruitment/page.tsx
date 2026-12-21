"use client";

import { useState } from "react";
import Link from "next/link";
import { CandidateDialog } from "@/components/CandidateDialog";
import { can } from "@/components/nav";
import { CATEGORIES } from "@/components/Person";
import { Dialog, Load, Page, Problem, RecordForm, Section, Status, Table, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAction, useData } from "@/lib/data";

interface Vacancy { id: number; title: string; division_id: number; positions_open: number; status: string; terms_of_reference: string }
interface Candidate { id: number; full_name: string; email: string; phone: string; cover_note: string; stage: string; resume_file_id: number | null }
const STAGES = ["applied", "shortlisted", "interviewed", "selected", "rejected"];

export default function HiringPage() {
  const { user } = useAuth();
  const vacancies = useData<Vacancy[]>("/api/vacancies");
  const divisions = useData<{ id: number; name: string }[]>(can(user!, "organisation:view") ? "/api/divisions" : null);
  const [openId, setOpenId] = useState<number | null>(null);
  const vacancy = vacancies.data?.find((v) => v.id === openId) ?? vacancies.data?.find((v) => v.status === "published") ?? vacancies.data?.[0];
  const candidates = useData<Candidate[]>(vacancy ? `/api/vacancies/${vacancy.id}/candidates` : null);
  const [adding, setAdding] = useState(false);
  const [hiring, setHiring] = useState<Candidate | null>(null);
  const [openCandidate, setOpenCandidate] = useState<number | null>(null);
  const [letter, setLetter] = useState("");
  const { busy, error, run } = useAction();
  const edit = can(user!, "recruitment:edit");
  const where = (v: Vacancy) => divisions.data?.find((d) => d.id === v.division_id)?.name;

  return (
    <Page title="Hiring" note={<Link href="/jobs" className="underline">Public job page</Link>} actions={can(user!, "recruitment:create") && divisions.data && <button className="btn btn-primary" onClick={() => setAdding(true)}>New vacancy</button>}>
      {error && <Problem message={error} />}
      <Section title="Vacancies">
        <Load from={vacancies} rows={4}>{(rows) => <Table rows={rows} empty="No vacancies yet." onOpen={(v) => setOpenId(v.id)} columns={[{ head: "Job", cell: (v) => <span style={{ color: v.id === vacancy?.id ? "var(--color-primary)" : undefined }}>{v.title}</span> }, ...(divisions.data ? [{ head: "Division", cell: (v: Vacancy) => where(v) }] : []), { head: "Places", cell: (v) => v.positions_open, end: true }, { head: "Status", cell: (v) => <Status value={v.status} /> }]} />}</Load>
      </Section>
      {vacancy && (
        <Section title={`Candidates for ${vacancy.title}`} note={vacancy.terms_of_reference} actions={<>
          {vacancy.status === "draft" && can(user!, "recruitment:create") && <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api.post(`/api/vacancies/${vacancy.id}/submit`))}>Send for approval</button>}
          {vacancy.status === "published" && edit && <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => api.post(`/api/vacancies/${vacancy.id}/close`))}>Close vacancy</button>}
        </>}>
          <Load from={candidates} rows={3}>
            {(all) => !all.length ? <p className="py-8">{vacancy.status === "published" ? "No one has applied yet." : "People can apply once the vacancy is approved."}</p> : (
              <div className="grid grid-flow-col auto-cols-[minmax(240px,1fr)] gap-5 overflow-x-auto pt-5 pb-2">
                {STAGES.map((stage) => {
                  const rows = all.filter((c) => c.stage === stage);
                  return (
                    <div key={stage}>
                      <h3 className="font-semibold pb-2">{words(stage)} <span className="font-normal" style={{ color: "var(--color-ink-soft)" }}>{rows.length}</span></h3>
                      <div className="grid gap-3">
                        {rows.map((c) => (
                          <article key={c.id} className="p-4 grid gap-3" style={{ background: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: "var(--radius)" }}>
                            <div><button className="font-semibold text-left hover:underline" onClick={() => setOpenCandidate(c.id)}>{c.full_name}</button><p className="text-sm break-all" style={{ color: "var(--color-ink-soft)" }}>{c.email}</p><p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{c.phone}</p></div>
                            {edit && stage !== "selected" && (
                              <div className="grid gap-2">
                                <select className="input h-11" aria-label={`Move ${c.full_name}`} value={stage} disabled={busy} onChange={(e) => run(() => api.put(`/api/candidates/${c.id}/stage`, { stage: e.target.value }))}>{STAGES.filter((s) => s !== "selected").map((s) => <option key={s} value={s}>{words(s)}</option>)}</select>
                                {stage === "interviewed" && <button className="btn btn-primary" onClick={() => setHiring(c)}>Hire</button>}
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Load>
        </Section>
      )}
      {adding && <Dialog title="New vacancy" onClose={() => setAdding(false)}><RecordForm submit="Save draft" onDone={() => setAdding(false)} initial={{ positions_open: 1 }} fields={[{ name: "title", label: "Job title", required: true, wide: true }, { name: "division_id", label: "Division", type: "select", required: true, options: divisions.data!.map((d) => [String(d.id), d.name]) }, { name: "positions_open", label: "Places", type: "number", min: 1, required: true }, { name: "terms_of_reference", label: "About the job", type: "textarea", required: true }]} save={(v) => api.post("/api/vacancies", { ...v, division_id: Number(v.division_id) })} /></Dialog>}
      {openCandidate && candidates.data?.some((c) => c.id === openCandidate) && <CandidateDialog candidate={candidates.data.find((c) => c.id === openCandidate)!} edit={edit} onClose={() => setOpenCandidate(null)} />}
      {hiring && <Dialog title={`Hire ${hiring.full_name}`} onClose={() => setHiring(null)}><RecordForm submit="Hire and create letter" onDone={() => setHiring(null)} initial={{ designation: vacancy?.title, employment_category: "regular" }} fields={[{ name: "designation", label: "Job title", required: true }, { name: "employment_category", label: "Type of employment", type: "select", required: true, options: CATEGORIES }, { name: "date_of_joining", label: "Joining date", type: "date", required: true, hint: "This adds them as an employee." }]} save={async (v) => setLetter((await api.post<{ letter_text: string }>(`/api/candidates/${hiring.id}/select`, v)).letter_text)} /></Dialog>}
      {letter && <Dialog wide title="Appointment letter" onClose={() => setLetter("")}><div className="grid gap-5"><p className="whitespace-pre-line">{letter}</p><div><button className="btn btn-primary" onClick={() => run(() => navigator.clipboard.writeText(letter))}>Copy letter</button></div></div></Dialog>}
    </Page>
  );
}
