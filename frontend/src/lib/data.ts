"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";

const cache = new Map<string, unknown>();
const CHANGED = "data-changed";

export const clearCache = () => cache.clear();
/** Call after anything was saved: every list on screen reloads itself. */
export const refreshAll = () => window.dispatchEvent(new Event(CHANGED));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The free server sleeps when idle, so a first request can fail or take a minute. Reads are safe to repeat. */
async function getPatiently<T>(path: string, stopped: () => boolean): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api.get<T>(path);
    } catch (e) {
      const passing = e instanceof ApiError && [0, 502, 503, 504].includes(e.status);
      if (!passing || attempt >= 5 || stopped()) throw e;
      await wait(1500 * (attempt + 1));
    }
  }
}

/** Loads a list or record. Shows the last copy at once while a fresh one loads. Pass null to skip. */
export function useData<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path });
  const run = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const mine = ++run.current;
    const stale = () => mine !== run.current;
    setState((s) => ({ path, data: s.path === path ? s.data : undefined }));
    try {
      const data = await getPatiently<T>(path, stale);
      cache.set(path, data);
      if (!stale()) setState({ path, data });
    } catch (e) {
      if (!stale()) setState((s) => ({ path, data: s.data, error: e instanceof Error ? e.message : "Could not load this" }));
    }
  }, [path]);

  useEffect(() => {
    reload();
    // Another device may have changed things, so look again when someone comes back to this tab.
    const onVisible = () => document.visibilityState === "visible" && reload();
    window.addEventListener(CHANGED, reload);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      run.current++;
      window.removeEventListener(CHANGED, reload);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);

  const data = (state.path === path ? state.data : undefined) ?? (path ? (cache.get(path) as T | undefined) : undefined);
  return { data, error: state.path === path ? state.error : undefined, loading: !!path && data === undefined && !state.error, reload };
}

/** Runs a save with a busy flag and a message when it fails. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = useCallback(async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError("");
    try {
      await work();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}
