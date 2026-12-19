import { useCallback } from "react";
import { fetchMethodMetrics } from "@/lib/api";
import { usePolling } from "./usePolling";

const METRICS_INTERVAL_MS = 15_000;

export function useMethodMetrics(serviceId: string, methodId: string) {
  const fetcher = useCallback(() => fetchMethodMetrics({ serviceId, methodId }), [serviceId, methodId]);
  return usePolling(fetcher, METRICS_INTERVAL_MS);
}
