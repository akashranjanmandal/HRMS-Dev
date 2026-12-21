"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";
import { can } from "./nav";
import { Confirm, day, Dialog, RecordForm } from "./ui";

interface Notice { id: number; title: string; body: string; created_at: string }
/** News for everyone. `post` also shows the button for people who may write it. */
export function Announcements({ post }: { post?: boolean }) {
  const { user } = useAuth();
  const list = useData<Notice[]>("/api/announcements");
  const [writing, setWriting] = useState(false);
  const [removing, setRemoving] = useState<Notice | null>(null);
  const write = post && user && user.scope === "organisation" && can(user, "announcement:create");
  if (!list.data?.length && !write) return null;
  return (
    <section className="grid gap-3">
      {list.data?.map((n) => (
        <article key={n.id} className="flex flex-wrap items-start justify-between gap-3 p-5" style={{ background: "var(--color-primary-tint)", borderRadius: "var(--radius)" }}>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{n.title}</h2>
            {n.body && <p className="whitespace-pre-line">{n.body}</p>}
            <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{day(n.created_at)}</p>
          </div>
          {write && <button className="underline text-sm" onClick={() => setRemoving(n)}>Remove</button>}
        </article>
      ))}
      {write && <div><button className="btn btn-ghost" onClick={() => setWriting(true)}>Post an announcement</button></div>}
      {writing && <Dialog title="Post an announcement" onClose={() => setWriting(false)}><RecordForm submit="Post to everyone" onDone={() => setWriting(false)} fields={[{ name: "title", label: "Title", required: true, wide: true }, { name: "body", label: "Message", type: "textarea" }, { name: "expires_on", label: "Show until", type: "date" }]} save={(v) => api.post("/api/announcements", v)} /></Dialog>}
      {removing && <Confirm title="Remove announcement" text={removing.title} yes="Remove" work={() => api.del(`/api/announcements/${removing.id}`)} onClose={() => setRemoving(null)} />}
    </section>
  );
}
