"use client";

import { useState } from "react";
import { openFile } from "@/lib/api";
import { useData } from "@/lib/data";
import { Load, Problem, Section, Table } from "./ui";

interface Event { id: number; person: string; kind: string; captured_at: string; received_at: string; lat: number | null; lng: number | null; title: string; notes: string; has_photo: boolean; system_note: string }
const KIND: Record<string, string> = { login: "Signed in", logout: "Signed out", check_in: "Checked in", check_out: "Checked out", report: "Site report" };
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** What was recorded in the field app: when it happened, and when it reached the server. */
export function FieldActivity({ team }: { team: boolean }) {
  const events = useData<Event[]>("/api/field/events");
  const [error, setError] = useState("");
  const link = { color: "var(--color-primary)" };
  return (
    <Section title={team ? "Field app activity" : "Your field app activity"}>
      {error && <div className="mt-3"><Problem message={error} /></div>}
      <Load from={events} rows={4}>
        {(rows) => <Table rows={rows} empty="Nothing recorded in the field app yet." columns={[
          ...(team ? [{ head: "Person", cell: (e: Event) => <b className="font-semibold">{e.person}</b> }] : []),
          { head: "What", cell: (e) => <span className="block whitespace-normal min-w-44">{e.title || KIND[e.kind]}{(e.notes || e.system_note) && <span className="block text-sm" style={{ color: "var(--color-ink-soft)" }}>{[e.notes, e.system_note].filter(Boolean).join(" ")}</span>}</span> },
          { head: "When", cell: (e) => <span className="whitespace-nowrap">{when(e.captured_at)}</span> },
          { head: "Reached the server", cell: (e) => <span className="whitespace-nowrap">{Date.parse(e.received_at) - Date.parse(e.captured_at) > 3e5 ? `${when(e.received_at)}, was offline` : "Straight away"}</span> },
          { head: "", cell: (e) => <span className="flex gap-4">
            {e.lat !== null && <a className="underline" style={link} target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${e.lat}&mlon=${e.lng}#map=16/${e.lat}/${e.lng}`}>Map</a>}
            {e.has_photo && <button className="underline" style={link} onClick={() => openFile(`/api/field/events/${e.id}/photo`).catch(() => setError("That photo is no longer on the server."))}>Photo</button>}
          </span> },
        ]} />}
      </Load>
    </Section>
  );
}
