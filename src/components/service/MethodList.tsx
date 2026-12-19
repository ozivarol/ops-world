import { severityOf, STATUS_UI } from "@/lib/health";
import { formatPercent } from "@/lib/metricSeries";
import { matchesSearch } from "@/lib/search";
import type { MethodSummary } from "@/types/catalog";
import type { MethodHealth } from "@/types/metrics";
import styles from "./MethodList.module.css";

interface MethodListProps {
  methods: MethodSummary[];
  health: MethodHealth[];
  error: string | null;
  query: string;
  onQueryChange: (query: string) => void;
  selectedId: string | null;
  onSelect: (methodId: string) => void;
}

/** Searchable methods with their error rate; troubled ones come first. */
export function MethodList({ methods, health, error, query, onQueryChange, selectedId, onSelect }: MethodListProps) {
  const healthById = new Map(health.map((h) => [h.methodId, h]));
  const visible = methods
    .filter((m) => matchesSearch(`${m.verb} ${m.path}`, query))
    .sort((a, b) => severityOf(healthById.get(b.id)?.status) - severityOf(healthById.get(a.id)?.status));

  return (
    <div className={styles.list}>
      <input
        type="search"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="Method ara"
        aria-label="Method ara"
      />
      {error && (
        <p className={styles.note} role="alert">
          Oranlar alınamadı: {error}
        </p>
      )}
      {visible.length === 0 && <p className={styles.note}>Aramana uyan method yok.</p>}
      <ul>
        {visible.map((method) => {
          const item = healthById.get(method.id);
          return (
            <li key={method.id}>
              <button type="button" aria-pressed={method.id === selectedId} onClick={() => onSelect(method.id)}>
                <span className={styles.verb} data-verb={method.verb}>
                  {method.verb}
                </span>
                <span className={styles.path}>{method.path}</span>
                {item && (
                  <span className={styles.rate} title={`Error rate, ${STATUS_UI[item.status].label}`}>
                    {formatPercent(item.errorRate)}
                    <i style={{ background: STATUS_UI[item.status].color }}>{STATUS_UI[item.status].icon}</i>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
