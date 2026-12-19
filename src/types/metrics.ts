export type HealthStatus = "healthy" | "warning" | "critical";

export interface HealthSummary {
  /** Percentages, 0-100. */
  successRate: number;
  errorRate: number;
  requestsPerMinute: number;
  status: HealthStatus;
}

export interface ServiceHealth extends HealthSummary {
  serviceId: string;
}

export interface ServicesHealthResponse {
  services: ServiceHealth[];
}

export interface ServiceMethodsHealthRequest {
  serviceId: string;
}

export interface MethodHealth extends HealthSummary {
  methodId: string;
}

export interface ServiceMethodsHealthResponse {
  serviceId: string;
  methods: MethodHealth[];
}

export interface MethodMetricsRequest {
  serviceId: string;
  methodId: string;
}

export interface MetricPoint {
  /** Epoch milliseconds, start of the minute. */
  timestamp: number;
  requests: number;
  errors: number;
  p95Ms: number;
}

export interface MethodMetricsResponse {
  methodId: string;
  points: MetricPoint[];
}
