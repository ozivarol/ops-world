import type { HealthStatus } from "@/types/metrics";

export const STATUS_UI: Record<HealthStatus, { label: string; icon: string; color: string }> = {
  healthy: { label: "Sağlıklı", icon: "✓", color: "#0aac23" },
  warning: { label: "Dikkat", icon: "!", color: "#fbb315" },
  critical: { label: "Sorunlu", icon: "✕", color: "#dc3c3d" },
};

const SEVERITY: HealthStatus[] = ["healthy", "warning", "critical"];

/** For sorting: higher is worse; unknown comes last. */
export const severityOf = (status: HealthStatus | null | undefined) => (status ? SEVERITY.indexOf(status) : -1);

export function statusFromErrorRate(errorRate: number): HealthStatus {
  if (errorRate >= 5) return "critical";
  if (errorRate >= 2) return "warning";
  return "healthy";
}

export function worstStatus(statuses: HealthStatus[]): HealthStatus | null {
  if (statuses.length === 0) return null;
  return statuses.reduce((a, b) => (SEVERITY.indexOf(b) > SEVERITY.indexOf(a) ? b : a));
}
