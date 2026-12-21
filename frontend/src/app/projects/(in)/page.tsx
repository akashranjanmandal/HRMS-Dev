"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bar } from "@/components/projects/Bar";
import { day, Load, Page, plural, SearchBox, Section, Status } from "@/components/ui";
import { useData } from "@/lib/data";
import type { Overview, ProjectRow } from "@/lib/projects";
import Link from "next/link";

const soft = { color: "var(--color-ink-soft)" };

export default function ProjectsPage() {
  const router = useRouter();
  const list = useData<ProjectRow[]>("/api/pma/projects");
  const mine = useData<Overview>("/api/pma/overview");
  const [q, setQ] = useState("");
  return (
    <Page title="Projects" actions={(list.data?.length ?? 0) > 6 && <SearchBox label="Search projects" value={q} onChange={setQ} />}>
      <div className="grid xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)] gap-10 items-start">
        <Load from={list}>{(rows) => rows.length ? (
          <div className="grid md:grid-cols-2 gap-5">
            {rows.filter((p) => `${p.name} ${p.code} ${p.client}`.toLowerCase().includes(q.toLowerCase())).map((p) => (
              <button key={p.id} className="card text-left grid gap-4 content-start" onClick={() => router.push(`/projects/view?id=${p.id}`)}>
                <span className="flex justify-between gap-3 text-sm" style={soft}><span>{p.code}</span><Status value={p.status} /></span>
                <span><b className="block text-xl" style={{ fontFamily: "var(--font-display)" }}>{p.name}</b><span className="text-sm" style={soft}>{p.client ?? p.division}</span></span>
                <Bar value={p.progress} label={`${p.name} progress`} />
                <span className="flex flex-wrap gap-x-5 gap-y-1 text-sm" style={soft}>
                  <span>{p.done} of {plural(p.tasks, "task")}</span><span>{plural(p.people, "person", "people")}</span>{p.end_date && <span>Ends {day(p.end_date)}</span>}
                  {p.late > 0 && <span className="font-semibold" style={{ color: "var(--color-bad)" }}>{p.late} late</span>}
                </span>
              </button>
            ))}
          </div>
        ) : <p style={soft}>You are not on a project yet.</p>}</Load>
        <div className="grid gap-10">
          <Section title="My tasks" actions={<Link href="/projects/tasks" className="font-semibold text-sm" style={{ color: "var(--color-primary)" }}>All</Link>}>
            <Load from={mine} rows={3}>{({ tasks }) => tasks.length ? tasks.slice(0, 5).map((t) => (
              <Link key={t.id} href={`/projects/tasks?task=${t.id}`} className="flex justify-between gap-4 py-3" style={{ borderBottom: "1px solid var(--color-line)" }}>
                <span><b className="block font-semibold">{t.title}</b><span className="text-sm" style={soft}>{t.project}</span></span>
                {t.due_date && <span className="text-sm whitespace-nowrap" style={{ color: t.late ? "var(--color-bad)" : "var(--color-ink-soft)" }}>{t.late ? "Late" : day(t.due_date)}</span>}
              </Link>
            )) : <p className="py-4" style={soft}>Nothing to do.</p>}</Load>
          </Section>
          {!!mine.data?.milestones.length && (
            <Section title="Next milestones">
              {mine.data.milestones.map((m) => (
                <Link key={m.id} href={`/projects/view?id=${m.project_id}`} className="flex justify-between gap-4 py-3" style={{ borderBottom: "1px solid var(--color-line)" }}>
                  <span><b className="block font-semibold">{m.name}</b><span className="text-sm" style={soft}>{m.project}</span></span>
                  <span className="text-sm whitespace-nowrap" style={{ color: m.late ? "var(--color-bad)" : "var(--color-ink-soft)" }}>{day(m.due_date)}</span>
                </Link>
              ))}
            </Section>
          )}
        </div>
      </div>
    </Page>
  );
}
