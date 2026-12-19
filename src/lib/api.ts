import type { ApiError } from "@/types/api";
import type {
  MethodMetricsRequest,
  MethodMetricsResponse,
  ServiceMethodsHealthRequest,
  ServiceMethodsHealthResponse,
  ServicesHealthResponse,
} from "@/types/metrics";

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    const error: ApiError | null = await response.json().catch(() => null);
    throw new Error(error?.message ?? `İstek başarısız oldu (${response.status}).`);
  }
  return response.json();
}

export function fetchServicesHealth(): Promise<ServicesHealthResponse> {
  return getJson("/api/health");
}

export function fetchServiceMethodsHealth({
  serviceId,
}: ServiceMethodsHealthRequest): Promise<ServiceMethodsHealthResponse> {
  return getJson(`/api/services/${encodeURIComponent(serviceId)}/methods`);
}

export function fetchMethodMetrics({ serviceId, methodId }: MethodMetricsRequest): Promise<MethodMetricsResponse> {
  return getJson(`/api/services/${encodeURIComponent(serviceId)}/methods/${encodeURIComponent(methodId)}/metrics`);
}
