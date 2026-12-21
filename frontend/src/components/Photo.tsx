"use client";

import { useEffect, useRef, useState } from "react";
import { api, imageUrl } from "@/lib/api";
import { useAction } from "@/lib/data";
import { Problem } from "./ui";

export function Photo({ id, fileId, name, edit }: { id: number; fileId: number | null; name: string; edit?: boolean }) {
  const [src, setSrc] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, run } = useAction();
  useEffect(() => {
    if (!fileId) return setSrc("");
    let url = "", gone = false;
    imageUrl(`/api/employees/${id}/photo`).then((u) => { url = u; if (gone) URL.revokeObjectURL(u); else setSrc(u); }, () => {});
    return () => { gone = true; URL.revokeObjectURL(url); };
  }, [id, fileId]);
  return (
    <div className="flex flex-wrap items-center gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={name} className="w-20 h-20 object-cover rounded-full" /> : <span aria-hidden className="w-20 h-20 grid place-items-center rounded-full text-2xl font-semibold" style={{ background: "var(--color-primary-tint)", color: "var(--color-primary)" }}>{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
      {edit && <button className="btn btn-ghost" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Saving" : fileId ? "Change photo" : "Add photo"}</button>}
      <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) run(() => api.upload(`/api/employees/${id}/photo`, { file }, "PUT")); }} />
      {error && <Problem message={error} />}
    </div>
  );
}
