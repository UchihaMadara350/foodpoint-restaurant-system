"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { get } from "@/lib/api";
import type { TableSession } from "./types";

type SyncState = { active: boolean; signature: string | null };

/**
 * Live table-session state for the current device.
 * Pass `pollIntervalMs` to keep it fresh in the background — e.g. so an
 * order cancelled by the restaurant disappears from the customer's screen
 * without a manual refresh.
 *
 * Background polls are change-gated: they first hit the tiny
 * `/api/session/sync` endpoint and only pull the full session when the
 * change signature differs. Nothing changed → no refetch, no state update,
 * no re-render. Polls are also silent: no loading flashes, and the last
 * good state is kept if a refresh fails.
 */
export function useSession(opts: { pollIntervalMs?: number } = {}) {
  const [session, setSession] = useState<TableSession | null | undefined>(
    undefined,
  );
  const [error, setError] = useState<string | null>(null);
  const lastSync = useRef<SyncState | undefined>(undefined);

  const fetchFull = useCallback(async () => {
    const d = await get<{ session: TableSession | null; signature: string | null }>(
      "/api/session",
    );
    lastSync.current = { active: d.session !== null, signature: d.signature };
    setSession(d.session);
  }, []);

  const refresh = useCallback(
    async (silent: boolean) => {
      try {
        if (silent && lastSync.current) {
          // Cheap change check first — skip the heavy reload when nothing changed.
          const s = await get<SyncState>("/api/session/sync");
          if (
            s.active === lastSync.current.active &&
            s.signature === lastSync.current.signature
          ) {
            return;
          }
          lastSync.current = s;
          if (!s.active) {
            setSession(null);
            return;
          }
          // Something changed — fall through to the full fetch below.
        }
        await fetchFull();
        if (!silent) setError(null);
      } catch (e) {
        // Silent polls keep the last good state instead of flashing errors.
        if (!silent) {
          setError(
            e instanceof Error ? e.message : "Could not load your session.",
          );
        }
      }
    },
    [fetchFull],
  );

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
