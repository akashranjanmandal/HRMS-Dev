"use client";

import { useState } from "react";
import { api, openFile } from "@/lib/api";
import { useAction, useData } from "@/lib/data";
import { Confirm, day, Dialog, Load, Problem, RecordForm, Section, Table } from "@/components/ui";

interface ProjectFile { id: number; title: string; category: string; task_id: number | null; version: number; version_id: number; file_name: string; by: string; at: string; can_change: boolean }

/** Files of a project, or of one task in it. */
export function Files({ projectId, taskId, add, money }: { projectId: number; taskId?: number; add: boolean; money: boolean }) {
  const list = useData<ProjectFile[]>(`/api/pma/projects/${projectId}/files`);
  const [adding, setAdding] = useState(false);
  const [replace, setReplace] = useState<ProjectFile | null>(null);
  const [remove, setRemove] = useState<ProjectFile | null>(null);
  const { busy, error, run } = useAction();
  const kinds = ["Photograph", "Project", "Work plan", "Report", ...(money ? ["Agreement", "Budget"] : []), "Other"];
  return (
    <Section title="Files" actions={add && !adding && <button type="button" className="btn btn-ghost" onClick={() => setAdding(true)}>Add file</button>}>
      {error && <div className="mt-3"><Problem message={error} /></div>}
      {adding && (
        <div className="py-5">
          <RecordForm submit="Upload" onDone={() => setAdding(false)} initial={{ category: taskId ? "Photograph" : "" }} fields={[{ name: "title", label: "Name", required: true }, { name: "category", label: "Type", type: "select", required: true, options: kinds.map((k) => [k, k]) }, { name: "file", label: "File", type: "file", required: true, wide: true }]}
            save={(v) => api.upload(`/api/pma/projects/${projectId}/files`, { ...v, task_id: taskId })} />
        </div>
      )}
      <Load from={list} rows={2}>{(rows) => (
        <Table rows={rows.filter((f) => !taskId || f.task_id === taskId)} empty="No files yet." columns={[
          { head: "Name", cell: (f) => <button type="button" className="font-semibold text-left hover:underline" disabled={busy} onClick={() => run(() => openFile(`/api/pma/files/versions/${f.version_id}`))}>{f.title}</button> },
          { head: "Type", cell: (f) => f.category }, { head: "Added", cell: (f) => day(f.at) }, { head: "Version", end: true, cell: (f) => f.version },
          { head: "Change", end: true, cell: (f) => f.can_change && <span className="inline-flex gap-4"><button type="button" className="underline min-h-11" onClick={() => setReplace(f)}>Replace</button><button type="button" className="underline min-h-11" onClick={() => setRemove(f)}>Delete</button></span> },
        ]} />
      )}</Load>
      {replace && <Dialog title={replace.title} onClose={() => setReplace(null)}><RecordForm submit="Upload new version" onDone={() => setReplace(null)} fields={[{ name: "file", label: "File", type: "file", required: true, wide: true }]} save={(v) => api.upload(`/api/pma/files/${replace.id}/versions`, v)} /></Dialog>}
      {remove && <Confirm title="Delete this file?" text={remove.title} yes="Delete" work={() => api.del(`/api/pma/files/${remove.id}`)} onClose={() => setRemove(null)} />}
    </Section>
  );
}
