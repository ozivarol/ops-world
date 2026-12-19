import { statusFromErrorRate } from "@/lib/health";
import { seeded } from "@/lib/seeded";
import type { ServiceSummary } from "@/types/catalog";
import type { HealthSummary, MethodHealth, MetricPoint, ServiceHealth } from "@/types/metrics";

const MINUTE = 60_000;
const HEALTH_WINDOW_MINUTES = 5;

/** Methods that misbehave on purpose, so the world has something to find. */
const ERROR_RATE_OVERRIDES: Record<string, number> = {
  "payment-service-2": 0.6,
  "payment-service-7": 0.35,
  "stock-service-11": 0.28,
  "order-service-17": 0.22,
  "chat-service-6": 0.5,
  "telemetry-service-1": 0.18,
  "pricing-service-1": 0.12,
  "coupon-service-2": 0.45,
  "checkout-service-1": 0.3,
  "tax-rate-service-3": 0.2,
  "settlement-service-2": 0.4,
  "customs-service-1": 0.25,
};

function pointAt(methodId: string, minute: number): MetricPoint {
  const noise = (salt: string) => seeded(`${methodId}:${minute}:${salt}`);
  const phase = seeded(`${methodId}:phase`) * Math.PI * 2;
  const wave = 1 + 0.25 * Math.sin(minute / 6 + phase);
  const baseRequests = 80 + seeded(`${methodId}:load`) * 900;
  const baseErrorRate = ERROR_RATE_OVERRIDES[methodId] ?? 0.001 + seeded(`${methodId}:error`) * 0.008;
  const baseLatency = 35 + seeded(`${methodId}:latency`) * 260;

  const requests = Math.round(baseRequests * wave * (0.9 + noise("requests") * 0.2));
  const errors = Math.min(requests, Math.round(requests * baseErrorRate * (0.4 + noise("errors") * 1.2)));
  const p95Ms = Math.round(baseLatency * (0.85 + noise("latency") * 0.4) * (1 + baseErrorRate * 3));
  return { timestamp: minute * MINUTE, requests, errors, p95Ms };
}

/** Last `minutes` complete minutes, oldest first. */
export function getMethodPoints(methodId: string, now: number, minutes = 30): MetricPoint[] {
  const lastComplete = Math.floor(now / MINUTE) - 1;
  return Array.from({ length: minutes }, (_, i) => pointAt(methodId, lastComplete - minutes + 1 + i));
}

function summarize(points: MetricPoint[]): HealthSummary {
  const requests = points.reduce((sum, p) => sum + p.requests, 0);
  const errors = points.reduce((sum, p) => sum + p.errors, 0);
  const errorRate = requests === 0 ? 0 : (errors / requests) * 100;
  return {
    errorRate,
    successRate: 100 - errorRate,
    requestsPerMinute: Math.round(requests / HEALTH_WINDOW_MINUTES),
    status: statusFromErrorRate(errorRate),
  };
}

export function getServiceHealth(service: ServiceSummary, now: number): ServiceHealth {
  const points = service.methods.flatMap((m) => getMethodPoints(m.id, now, HEALTH_WINDOW_MINUTES));
  const health = summarize(points);
  // One broken method drowns in the traffic of the others; it must still be visible from outside.
  const hasBrokenMethod = service.methods.some((m) => getMethodHealth(m.id, now).status === "critical");
  const status = health.status === "healthy" && hasBrokenMethod ? "warning" : health.status;
  return { serviceId: service.id, ...health, status };
}

export function getMethodHealth(methodId: string, now: number): MethodHealth {
  return { methodId, ...summarize(getMethodPoints(methodId, now, HEALTH_WINDOW_MINUTES)) };
}
