"use client";

import { useEffect, useState } from "react";

/** A thin line at the top while the server is working. Quick requests never show it. */
export function ProgressBar() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const listen = (e: Event) => {
      if ((e as CustomEvent<number>).detail > 0) t ??= setTimeout(() => setOn(true), 250);
      else {
        clearTimeout(t);
        t = undefined;
        setOn(false);
      }
    };
    window.addEventListener("requests", listen);
    return () => {
      clearTimeout(t);
      window.removeEventListener("requests", listen);
    };
  }, []);
  return on ? <div className="progress" aria-hidden /> : null;
}
