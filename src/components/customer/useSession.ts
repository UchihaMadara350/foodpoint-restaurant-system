"use client";
import { useCallback, useEffect, useState } from "react";
import { get } from "@/lib/api";
import type { TableSession } from "./types";

/**
 * Live table-session state for the current device.
 * Pass `pollIntervalMs` to keep it fresh in the background — e.g. so an
 * order cancelled by the restaurant disappears from the customer's screen
 * without a manual refresh. Polls are silent: no loading flashes and the
 * last good state is kept if a refresh fails.
 */
export function useSession(opts: { pollIntervalMs?: number } = {}) {
  const [session, setSession] = useState<TableSession | null | undefined>(
    undefined,
  );
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (silent: boolean) => {
    try {
      const d = await get<{ session: TableSession | null }>("/api/session");
      setSession(d.session);
      if (!silent) setError(null);
    } catch (e) {
      if (!silent) {
        setError(
          e instanceof Error ? e.message : "Could not load your session.",
        );
      }
    }
  }, []);

  const reload = useCallback(() => refresh(false), [refresh]);

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  useEffect(() => {
    if (!opts.pollIntervalMs) return;
    const tick = () => {
      if (!document.hidden) void refresh(true);
    };
    const id = setInterval(tick, opts.pollIntervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.pollIntervalMs, refresh]);

  return {
    session,
    error,
    loading: session === undefined && !error,
    reload,
  };
}
