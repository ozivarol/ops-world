import { useCallback, useMemo } from "react";
import { fetchServiceMethodsHealth } from "@/lib/api";
import type { MethodHealth, ServiceMethodsHealthResponse } from "@/types/metrics";
import { usePolling } from "./usePolling";

const METHODS_INTERVAL_MS = 10_000;

/** Health of every method of a service, by method id; empty without a service. */
export function useMethodsHealth(serviceId: string | null): Map<string, MethodHealth> {
  const fetcher = useCallback(
    async (): Promise<ServiceMethodsHealthResponse | null> =>
      serviceId === null ? null : fetchServiceMethodsHealth({ serviceId }),
    [serviceId],
  );
  const { data } = usePolling(fetcher, METHODS_INTERVAL_MS);
  return useMemo(() => new Map(data?.methods.map((m) => [m.methodId, m])), [data]);
}
