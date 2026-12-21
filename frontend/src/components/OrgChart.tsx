"use client";

import Link from "next/link";
import { useData } from "@/lib/data";
import { Load } from "./ui";

interface Node { id: number; name: string; job: string; division: string; manager_id: number | null }

export function OrgChart() {
  const all = useData<Node[]>("/api/employees/chart");
  return (
    <Load from={all}>
      {(rows) => {
        const ids = new Set(rows.map((r) => r.id));
        const under = (id: number | null) => rows.filter((r) => (id === null ? !r.manager_id || !ids.has(r.manager_id) : r.manager_id === id)); // a manager outside this view starts a new branch
        const branch = (n: Node, depth: number) => {
          const team = under(n.id);
          const line = <span className="inline-block py-1.5"><Link href={`/employees?id=${n.id}`} className="font-semibold hover:underline">{n.name}</Link> <span style={{ color: "var(--color-ink-soft)" }}>{[n.job, n.division].filter(Boolean).join(", ")}</span></span>;
          return <li key={n.id}>{team.length ? <details open={depth < 2}><summary className="cursor-pointer">{line} <span className="text-sm">({team.length})</span></summary><ul className="tree">{team.map((t) => branch(t, depth + 1))}</ul></details> : line}</li>;
        };
        return rows.length ? <ul className="tree">{under(null).map((n) => branch(n, 0))}</ul> : <p>No one to show.</p>;
      }}
    </Load>
  );
}
