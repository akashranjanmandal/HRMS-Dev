"use client";

import { useState } from "react";
import { can } from "@/components/nav";
import { Dialog, Facts, Field, Load, Page, Pick, RecordForm, SearchBox, Section, Status, Table, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";

interface Review {
  id: number; cycle_name: string; employee_id: number; employee_name: string; stage: string; self_assessment_text: string; self_rating: number | null; supervisor_comments: string; supervisor_rating: number | null;
  division_head_comments: string; division_head_rating: number | null; salary_revision_recommended: boolean;
  parameters: { name: string; weight: number }[]; scale: string[]; scores: Record<string, number>; ratings: { id: number; given_by: string; parameter: string; rating: number }[];
}
const scale = (r: Review) => r.scale.map((text, i) => [String(i + 1), `${i + 1}, ${text.toLowerCase()}`] as [string, string]);
/** One rating for each measure of the round, then the overall one. */
const rating = (r: Review, name: string): Field[] => [
  ...r.parameters.map((p, i): Field => ({ name: `p${i}`, label: p.name, type: "select", required: true, options: scale(r) })),
  { name, label: "Overall rating", type: "select", required: true, options: scale(r) },
];
const answers = (r: Review, v: Record<string, unknown>, name: string) => ({
  ...Object.fromEntries(Object.entries(v).filter(([k]) => !/^p\d+$/.test(k))), [name]: Number(v[name]), ratings: r.parameters.map((p, i) => ({ parameter: p.name, rating: Number(v[`p${i}`]) })),
});
const WHO: [string, string][] = [["self", "Self"], ["supervisor", "Supervisor"], ["division_head", "Division head"]];
const STEPS = ["self_assessment", "supervisor_review", "division_head_review", "completed"];

export default function ReviewsPage() {
  const { user } = useAuth();
  const team = user!.scope !== "own" && can(user!, "appraisal:approve");
  const mine = useData<Review[]>(user!.employee_id ? "/api/appraisal/mine" : null);
  const everyone = useData<Review[]>(team ? "/api/appraisal" : null);
  const [open, setOpen] = useState<Review | null>(null);
  const [starting, setStarting] = useState(false);
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("");
  const close = () => setOpen(null);
  const own = open?.employee_id === user!.employee_id;

  return (
    <Page title="Performance reviews" actions={user!.scope === "organisation" && can(user!, "appraisal:create") && <button className="btn btn-primary" onClick={() => setStarting(true)}>Start a review round</button>}>
      {!!user!.employee_id && (
        <Section title="Your reviews">
          <Load from={mine} rows={2}>{(rows) => <Table rows={rows} empty="You have no reviews yet." onOpen={setOpen} columns={[{ head: "Review", cell: (r) => r.cycle_name }, { head: "Step", cell: (r) => (r.stage === "self_assessment" ? <b style={{ color: "var(--color-primary)" }}>Your turn: write your self assessment</b> : <Status value={r.stage} />) }]} />}</Load>
        </Section>
      )}
      {team && (
        <Section title="Team reviews" actions={<><SearchBox label="Find a person" value={q} onChange={setQ} /><Pick label="Step" value={stage} onChange={setStage} options={[["", "Any step"], ...STEPS.map((s) => [s, words(s)] as [string, string])]} /></>}>
          <Load from={everyone}>{(rows) => <Table onOpen={setOpen} empty="No reviews to show." rows={rows.filter((r) => (!stage || r.stage === stage) && r.employee_name.toLowerCase().includes(q.toLowerCase()))} columns={[{ head: "Person", cell: (r) => r.employee_name }, { head: "Review", cell: (r) => r.cycle_name }, { head: "Step", cell: (r) => <Status value={r.stage} /> }, { head: "Final rating", cell: (r) => r.division_head_rating ?? "Not yet", end: true }]} />}</Load>
        </Section>
      )}
      {open && (
        <Dialog wide title={own ? open.cycle_name : `${open.employee_name}, ${open.cycle_name}`} onClose={close}>
          <div className="grid gap-6">
            {open.stage !== "self_assessment" && <Facts items={([["Self assessment", open.self_assessment_text, open.self_rating], ["Supervisor", open.supervisor_comments, open.supervisor_rating], ["Division head", open.division_head_comments, open.division_head_rating]] as const).filter(([, , r]) => r).map(([who, text, r]) => [`${who}: ${r} out of ${open.scale.length}`, text])} />}
            {open.ratings.length > 0 && <Table empty="" rows={[...open.parameters.map((p, id) => ({ id, name: p.name, get: (w: string) => open.ratings.find((x) => x.given_by === w && x.parameter === p.name)?.rating })), { id: -1, name: "Weighted score", get: (w: string) => open.scores[w] }]} columns={[{ head: "Measure", cell: (m) => m.name }, ...WHO.filter(([w]) => open.scores[w]).map(([w, head]) => ({ head, end: true, cell: (m: { get: (w: string) => number | undefined }) => m.get(w) ?? "None" }))]} />}
            {open.stage === "completed" && open.salary_revision_recommended && <p>A salary revision was recommended.</p>}
            {open.stage === "self_assessment" && own && <RecordForm submit="Send to supervisor" onDone={close} fields={[{ name: "self_assessment_text", label: "What went well, and what would you improve?", type: "textarea", required: true }, ...rating(open, "self_rating")]} save={(v) => api.post(`/api/appraisal/reviews/${open.id}/self-assessment`, answers(open, v, "self_rating"))} />}
            {open.stage === "self_assessment" && !own && <p>Waiting for {open.employee_name} to write a self assessment.</p>}
            {open.stage === "supervisor_review" && team && !own && <RecordForm submit="Send to division head" onDone={close} fields={[{ name: "supervisor_comments", label: "Supervisor comments", type: "textarea", required: true }, ...rating(open, "supervisor_rating")]} save={(v) => api.post(`/api/appraisal/reviews/${open.id}/supervisor-review`, answers(open, v, "supervisor_rating"))} />}
            {open.stage === "division_head_review" && team && !own && <RecordForm submit="Complete review" onDone={close} fields={[{ name: "division_head_comments", label: "Division head comments", type: "textarea", required: true }, ...rating(open, "division_head_rating"), { name: "salary_revision_recommended", label: "Recommend a salary revision", type: "checkbox", wide: true }]} save={(v) => api.post(`/api/appraisal/reviews/${open.id}/division-head-review`, answers(open, v, "division_head_rating"))} />}
          </div>
        </Dialog>
      )}
      {starting && <Dialog title="Start a review round" onClose={() => setStarting(false)}><RecordForm submit="Start for all active staff" onDone={() => setStarting(false)} fields={[{ name: "name", label: "Name", required: true, wide: true, hint: "For example, Annual review 2027." }, { name: "period_start", label: "From", type: "date", required: true }, { name: "period_end", label: "To", type: "date", required: true }, { name: "due_date", label: "Finish by", type: "date" }]} save={(v) => api.post("/api/appraisal/cycles", v)} /></Dialog>}
    </Page>
  );
}
