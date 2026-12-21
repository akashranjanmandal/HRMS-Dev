"use client";

import { useState } from "react";
import { PublicPage } from "@/components/PublicPage";
import { Load, Page, plural, RecordForm } from "@/components/ui";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";

interface Job { id: number; title: string; division_name: string; positions_open: number; terms_of_reference: string }

export default function JobsPage() {
  const jobs = useData<Job[]>("/api/public/vacancies");
  const [openId, setOpenId] = useState<number | null>(null);
  const [sent, setSent] = useState("");
  const [warning, setWarning] = useState("");

  async function apply(job: Job, { resume, ...v }: Record<string, unknown>) {
    const made = await api.post<{ id: number; resume_key: string }>(`/api/public/vacancies/${job.id}/apply`, v);
    // The application is saved by now, so a failed upload must not make them apply twice.
    await api.upload(`/api/public/candidates/${made.id}/resume/${made.resume_key}`, { file: resume }, "PUT").catch((e: Error) => setWarning(`We could not save your resume: ${e.message} Please contact us.`));
    setSent(job.title);
  }

  return (
    <PublicPage>
      <Page title="Open jobs">
        {sent && <div role="status" className="p-5" style={{ background: "var(--color-ok-tint)", color: "var(--color-ok)", borderRadius: "var(--radius)" }}>Your application for {sent} was received. {warning}</div>}
        <Load from={jobs}>
          {(rows) => rows.length ? <div className="grid gap-5">{rows.map((j) => (
            <article key={j.id} className="card grid gap-4">
              <div><h2 className="text-xl">{j.title}</h2><p style={{ color: "var(--color-ink-soft)" }}>{j.division_name}, {plural(j.positions_open, "place")}</p></div>
              <p className="whitespace-pre-line">{j.terms_of_reference}</p>
              {openId === j.id ? <RecordForm submit="Send application" onDone={() => { setOpenId(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} fields={[
                { name: "full_name", label: "Full name", required: true }, { name: "phone", label: "Phone", required: true }, { name: "email", label: "Email", type: "email", required: true, wide: true },
                { name: "resume", label: "Resume, PDF or Word", type: "file", accept: ".pdf,.docx", required: true, wide: true }, { name: "cover_note", label: "Note", type: "textarea" },
              ]} save={(v) => apply(j, v)} /> : <div><button className="btn btn-primary" onClick={() => { setSent(""); setWarning(""); setOpenId(j.id); }}>Apply</button></div>}
            </article>
          ))}</div> : <p>There are no open jobs right now.</p>}
        </Load>
      </Page>
    </PublicPage>
  );
}
