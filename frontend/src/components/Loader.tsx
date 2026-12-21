"use client";

import { useEffect, useState } from "react";

/** The two arcs of the company mark, drawing apart and together. */
export function Mark({ size = 56 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="5.6" aria-hidden>
      <path d="M8 9a6.5 6.5 0 0 1 0 13" />
      <path d="M24 9a6.5 6.5 0 0 0 0 13" />
    </svg>
  );
}

/** True once something has taken long enough that people need to be told why. */
export function useSlow(active: boolean, after = 5000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!active) return;
    const t = setTimeout(() => setSlow(true), after);
    return () => clearTimeout(t);
  }, [active, after]);
  return slow;
}

export const WAKING = "The server was asleep and is starting up. This can take up to a minute.";

export function FullLoader() {
  const slow = useSlow(true);
  return (
    <div className="min-h-dvh grid place-items-center p-6" role="status">
      <div className="grid justify-items-center gap-5 text-center">
        <Mark />
        <p className="text-sm max-w-xs min-h-12" style={{ color: "var(--color-ink-soft)" }}>{slow ? WAKING : <span className="sr-only">Loading</span>}</p>
      </div>
    </div>
  );
}
