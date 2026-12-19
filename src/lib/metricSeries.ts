import type { MetricPoint } from "@/types/metrics";

const integer = new Intl.NumberFormat("tr-TR");
const decimal = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const clock = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" });

export const formatInteger = (value: number) => integer.format(value);
export const formatPercent = (value: number) => `%${decimal.format(value)}`;
export const formatTime = (timestamp: number) => clock.format(timestamp);

/** Error percentage over one or more minutes, weighted by traffic. */
export function errorRateOf(points: MetricPoint[]): number {
  const requests = points.reduce((sum, p) => sum + p.requests, 0);
  const errors = points.reduce((sum, p) => sum + p.errors, 0);
  return requests === 0 ? 0 : (errors / requests) * 100;
}

export interface MetricSeries {
  title: string;
  value: (point: MetricPoint) => number;
  format: (value: number) => string;
}

export const METRIC_SERIES: MetricSeries[] = [
  { title: "Error rate", value: (p) => errorRateOf([p]), format: formatPercent },
  { title: "İstek / dakika", value: (p) => p.requests, format: formatInteger },
  { title: "p95 yanıt süresi", value: (p) => p.p95Ms, format: (v) => `${formatInteger(v)} ms` },
];
