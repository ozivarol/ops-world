import { useEffect, useState } from "react";

interface PollingResult<T> {
  fetcher: () => Promise<T>;
  data: T | null;
  error: string | null;
}

/** Calls `fetcher` now and then every `intervalMs`. `fetcher` must be referentially stable. */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs: number) {
  const [result, setResult] = useState<PollingResult<T> | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await fetcher();
        if (active) setResult({ fetcher, data, error: null });
      } catch (cause) {
        const error = cause instanceof Error ? cause.message : "Bilinmeyen hata.";
        // Keep the last good data on screen; the error is shown next to it.
        if (active) setResult((prev) => ({ fetcher, data: prev?.fetcher === fetcher ? prev.data : null, error }));
      }
    };
    void load();
    const timer = setInterval(load, intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [fetcher, intervalMs]);

  // A result from a previous fetcher belongs to another entity.
  return result?.fetcher === fetcher ? result : { data: null, error: null };
}
