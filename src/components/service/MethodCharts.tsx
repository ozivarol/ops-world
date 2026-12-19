import { useState } from "react";
import { useMethodMetrics } from "@/hooks/useMethodMetrics";
import { errorRateOf, formatInteger, formatPercent, formatTime, METRIC_SERIES } from "@/lib/metricSeries";
import type { MethodSummary } from "@/types/catalog";
import type { MetricPoint } from "@/types/metrics";
import styles from "./MethodCharts.module.css";
import { TimeSeriesChart } from "./TimeSeriesChart";

interface MethodChartsProps {
  serviceId: string;
  method: MethodSummary;
  /** Returns to the method list on narrow screens, where only one of them fits. */
  onBack: () => void;
}

export function MethodCharts({ serviceId, method, onBack }: MethodChartsProps) {
  const { data, error } = useMethodMetrics(serviceId, method.id);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const points = data?.points ?? [];
  const errorRate = errorRateOf(points);

  return (
    <div className={styles.charts}>
      <button type="button" className={styles.back} onClick={onBack}>
        ‹ Methodlar
      </button>
      <h3>
        <b>{method.verb}</b> {method.path}
      </h3>
      {error && <p role="alert">Metrikler alınamadı: {error}</p>}
      {!data && !error && <p>Metrikler yükleniyor…</p>}

      {points.length > 0 && (
        <>
          <dl className={styles.totals}>
            <dt>Success</dt>
            <dd>{formatPercent(100 - errorRate)}</dd>
            <dt>Error</dt>
            <dd>{formatPercent(errorRate)}</dd>
            <dt className={styles.period}>Son 30 dakika</dt>
          </dl>
          {METRIC_SERIES.map(({ title, value, format }) => (
            <TimeSeriesChart
              key={title}
              title={title}
              values={points.map(value)}
              labels={points.map((p) => formatTime(p.timestamp))}
              format={format}
              hoverIndex={hoverIndex}
              onHover={setHoverIndex}
            />
          ))}
          <MetricsTable points={points} />
        </>
      )}
    </div>
  );
}

function MetricsTable({ points }: { points: MetricPoint[] }) {
  return (
    <details className={styles.table}>
      <summary>Tablo olarak göster</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">Saat</th>
            <th scope="col">İstek</th>
            <th scope="col">Error</th>
            <th scope="col">Error rate</th>
            <th scope="col">p95 ms</th>
          </tr>
        </thead>
        <tbody>
          {[...points].reverse().map((p) => (
            <tr key={p.timestamp}>
              <td>{formatTime(p.timestamp)}</td>
              <td>{formatInteger(p.requests)}</td>
              <td>{formatInteger(p.errors)}</td>
              <td>{formatPercent(errorRateOf([p]))}</td>
              <td>{formatInteger(p.p95Ms)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
