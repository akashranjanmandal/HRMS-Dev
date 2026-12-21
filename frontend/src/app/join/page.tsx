"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PublicPage } from "@/components/PublicPage";
import { Confirm, Load, Page, Problem, RecordForm, Section } from "@/components/ui";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";

interface Form { name: string; job: string; company: string; submitted: boolean; files: { title: string; category: string }[] }

export default function JoinPage() {
  return <PublicPage><Suspense><JoiningForm /></Suspense></PublicPage>;
}

function JoiningForm() {
  const token = useSearchParams().get("token");
  const url = `/api/public/joining/${encodeURIComponent(token ?? "")}`;
  const form = useData<Form>(token ? url : null);
  const [round, setRound] = useState(0); // empties the file form after each upload
  const [ready, setReady] = useState<Record<string, unknown> | null>(null);
  if (!token) return <Problem message="This link is not complete. Open it again from your email." />;
  return (
    <Load from={form}>
      {(f) => f.submitted ? <Page title={`Thank you, ${f.name}`}><p>{f.company} has your details.</p></Page> : (
        <Page title={`Welcome, ${f.name}`} note={[f.job, f.company].filter(Boolean).join(", ")}>
          <Section title="1. Documents">
            <ul className="py-4">{f.files.map((x, i) => <li key={i}>{x.category}: {x.title}</li>)}</ul>
            <RecordForm key={round} submit="Add file" onDone={() => { setRound(round + 1); form.reload(); }} fields={[
              { name: "category", label: "Type", type: "select", required: true, options: [["Identity", "Identity, such as Aadhaar or PAN"], ["Bank", "Bank proof"], ["Certificate", "Certificate"], ["Photograph", "Photograph"]] },
              { name: "file", label: "File", type: "file", required: true },
            ]} save={(v) => api.upload(`${url}/files`, v)} />
          </Section>
          <Section title="2. Your details">
            <div className="pt-5"><RecordForm submit="Check and send" onDone={() => {}} fields={[
              { name: "date_of_birth", label: "Date of birth", type: "date", required: true }, { name: "gender", label: "Gender" }, { name: "phone", label: "Phone", required: true }, { name: "address", label: "Address", type: "textarea", required: true },
              { name: "emergency_contact_name", label: "Emergency contact", required: true }, { name: "emergency_contact_phone", label: "Emergency phone", required: true },
              { name: "educational_qualifications", label: "Education", type: "textarea" }, { name: "professional_qualifications", label: "Professional training", type: "textarea" }, { name: "employment_history", label: "Earlier jobs", type: "textarea" },
              { name: "bank_name", label: "Bank" }, { name: "bank_account_number", label: "Account number" }, { name: "bank_ifsc", label: "IFSC" }, { name: "pan_number", label: "PAN" }, { name: "aadhaar_number", label: "Aadhaar" }, { name: "pf_number", label: "PF number" }, { name: "esi_number", label: "ESI number" },
            ]} save={async (v) => setReady(v)} /></div>
          </Section>
          {ready && <Confirm title="Send your form" text={`${f.files.length ? "" : "You have not added any documents. "}You can't change the form after sending it.`} yes="Send" work={async () => { await api.post(url, ready); form.reload(); }} onClose={() => setReady(null)} />}
        </Page>
      )}
    </Load>
  );
}
