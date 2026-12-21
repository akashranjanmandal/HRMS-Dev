"use client";

import { useEffect, useState } from "react";
import { api, openFile } from "@/lib/api";

interface FieldEvent {
  id: number;
  person: string;
  kind: string;
  captured_at: string;
  received_at: string;
  lat: number | null;
  lng: number | null;
  title: string;
  notes: string;
  has_photo: boolean;
  system_note: string;
}

const KIND: Record<string, [string, string]> = {
  login: ["Signed in", "chip-info"], logout: ["Signed out", "chip-mute"], check_in: ["Checked in", "chip-ok"], check_out: ["Checked out", "chip-mute"], report: ["Report", "chip-warn"],
};
const when = (iso: string) => new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** What people recorded in the field app, with when it happened and when it reached the server. */
export function FieldActivity() {
  const [events, setEvents] = useState<FieldEvent[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get<FieldEvent[]>("/api/field/events").then(setEvents).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="card">
      <h3 className="text-base font-semibold">Field app activity</h3>
      <p className="text-sm mb-3" style={{ color: "var(--color-ink-soft)" }}>Sign-ins, attendance and site reports, including those recorded without a network.</p>
      {error && <p className="text-sm" style={{ color: "var(--color-bad)" }}>{error}</p>}
      {events?.length === 0 && <p className="text-sm py-6 text-center" style={{ color: "var(--color-ink-faint)" }}>Nothing recorded in the field app yet.</p>}
      {!!events?.length && (
        <div className="overflow-auto max-h-[32rem]">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ color: "var(--color-ink-faint)" }} className="text-left">
                <th className="pb-2 font-medium">Person</th>
                <th className="pb-2 font-medium">Activity</th>
                <th className="pb-2 font-medium">Happened</th>
                <th className="pb-2 font-medium">Reached server</th>
                <th className="pb-2 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => {
                const [label, chip] = KIND[e.kind];
                const late = Date.parse(e.received_at) - Date.parse(e.captured_at) > 5 * 60_000;
                return (
                  <tr key={e.id} style={{ borderTop: "1px solid var(--color-line)" }}>
                    <td className="py-2 font-medium">{e.person}</td>
                    <td className="py-2"><span className={`chip ${chip}`}>{label}</span></td>
                    <td className="py-2 whitespace-nowrap">{when(e.captured_at)}</td>
                    <td className="py-2">{late ? <span className="chip chip-warn">{when(e.received_at)}, offline</span> : "Right away"}</td>
                    <td className="py-2 whitespace-normal min-w-56">
                      {e.title && <span className="block font-medium">{e.title}</span>}
                      {e.notes && <span className="block">{e.notes}</span>}
                      {e.system_note && <span className="block" style={{ color: "var(--color-warn)" }}>{e.system_note}</span>}
                      <span className="flex gap-4">
                        {e.lat !== null && <a className="underline" style={{ color: "var(--color-primary)" }} target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${e.lat}&mlon=${e.lng}#map=16/${e.lat}/${e.lng}`}>Map</a>}
                        {e.has_photo && <button className="underline" style={{ color: "var(--color-primary)" }} onClick={() => openFile(`/api/field/events/${e.id}/photo`).catch((x) => setError(x.message))}>Photo</button>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
