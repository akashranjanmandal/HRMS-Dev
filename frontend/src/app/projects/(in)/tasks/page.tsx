"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TaskDialog } from "@/components/projects/TaskDialog";
import { TaskTable } from "@/components/projects/Tasks";
import { Load, Page, Skeleton, Tabs } from "@/components/ui";
import { useData } from "@/lib/data";
import type { Task } from "@/lib/projects";

export default function TasksPage() {
  return <Suspense fallback={<Skeleton />}><MyTasks /></Suspense>;
}

function MyTasks() {
  const list = useData<Task[]>("/api/pma/tasks/mine");
  const wanted = Number(useSearchParams().get("task"));
  const [tab, setTab] = useState<"open" | "done">("open");
  const [open, setOpen] = useState<Task | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (shown || !list.data) return;
    setShown(true);
    setOpen(list.data.find((t) => t.id === wanted) ?? null);
  }, [list.data, wanted, shown]);
  return (
    <Page title="My tasks">
      <div className="grid gap-4">
        <Tabs label="Tasks" value={tab} onChange={setTab} options={[["open", "Open"], ["done", "Done"]]} />
        <Load from={list}>{(rows) => <TaskTable project tasks={rows.filter((t) => (t.status === "done") === (tab === "done"))} onOpen={setOpen} />}</Load>
      </div>
      {open && <TaskDialog task={open} onClose={() => setOpen(null)} />}
    </Page>
  );
}
