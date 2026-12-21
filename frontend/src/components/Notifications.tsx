"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { readable } from "./ui";
import { api } from "@/lib/api";

interface Notification {
  id: number;
  message: string;
  created_at: string;
  read_at: string | null;
}

export function Notifications() {
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const unread = items.filter((n) => !n.read_at).length;

  useEffect(() => {
    api.get<Notification[]>("/api/notifications?limit=20").then(setItems).catch(() => {});
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  async function markRead() {
    await api.post("/api/notifications/read-all");
    setItems(items.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
  }

  return (
    <div ref={box} className="relative flex-none">
      <button className="w-11 h-11 rounded-full grid place-items-center relative" style={{ color: "var(--color-ink-soft)" }} aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={21} />
        {unread > 0 && <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-bad)" }} />}
      </button>
      {open && (
        <div className="card absolute right-0 mt-1 z-50 w-[min(24rem,calc(100vw-2rem))] max-h-[70vh] overflow-y-auto" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="flex items-center justify-between gap-3 mb-2">
            <h3 className="text-base font-semibold">Notifications</h3>
            {unread > 0 && <button className="text-sm font-medium" style={{ color: "var(--color-primary)" }} onClick={markRead}>Mark all read</button>}
          </div>
          {items.length === 0 && <p className="text-sm py-4" style={{ color: "var(--color-ink-faint)" }}>Nothing yet.</p>}
          {items.map((n) => (
            <div key={n.id} className="py-3 text-sm" style={{ borderTop: "1px solid var(--color-line)", fontWeight: n.read_at ? 400 : 600 }}>
              {readable(n.message)}
              <span className="block text-xs font-normal mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{new Date(n.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
