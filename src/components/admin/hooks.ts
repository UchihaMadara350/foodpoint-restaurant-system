"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";

/**
 * Fetch JSON from an admin API with loading / error / retry states.
 * Redirects to login when the session expired (401).
 */
export function useAdminQuery<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = [],
  opts: { pollIntervalMs?: number } = {},
) {
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const fetchOnce = useCallback(
    async (silent: boolean) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const d = await fetcherRef.current();
        setData(d);
        if (!silent) setError(null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          router.replace(
            `/admin/login?next=${encodeURIComponent(window.location.pathname)}`,
          );
          return;
        }
        // Silent polls keep the last good data instead of flashing an error.
        if (!silent) {
          setError(e instanceof Error ? e.message : "Something went wrong.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [router],
  );

  const reload = useCallback(() => fetchOnce(false), [fetchOnce]);

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // Optional live polling: refresh quietly on an interval and whenever the
  // tab becomes visible again. Skipped while the tab is hidden.
  useEffect(() => {
    if (!opts.pollIntervalMs) return;
    const tick = () => {
      if (!document.hidden) void fetchOnce(true);
    };
    const id = setInterval(tick, opts.pollIntervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.pollIntervalMs, fetchOnce]);

  return { data, loading, error, reload, setData };
}

/** POST/PATCH/DELETE wrapper that surfaces API errors as messages. */
export async function mutate<T>(fn: () => Promise<T>): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Something went wrong." };
  }
}

export function formatDateTime(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDate(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}
