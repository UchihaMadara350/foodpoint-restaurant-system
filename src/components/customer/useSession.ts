"use client";
import { useCallback, useEffect, useState } from "react";
import { get } from "@/lib/api";
import type { TableSession } from "./types";

/** Live table-session state for the current device. */
export function useSession() {
  const [session, setSession] = useState<TableSession | null | undefined>(
    undefined,
  );
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const d = await get<{ session: TableSession | null }>("/api/session");
      setSession(d.session);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your session.");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    session,
    error,
    loading: session === undefined && !error,
    reload,
  };
}
