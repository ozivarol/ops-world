import { useCallback, useState } from "react";
import { usePolling } from "@/hooks/usePolling";
import { fetchServiceMethodsHealth } from "@/lib/api";
import type { ServiceSummary } from "@/types/catalog";
import { MethodCharts } from "./MethodCharts";
import { MethodList } from "./MethodList";
import styles from "./ServiceScreen.module.css";

const METHODS_INTERVAL_MS = 10_000;

export interface ServiceScreenProps {
  service: ServiceSummary;
  methodId: string | null;
  onSelectMethod: (methodId: string | null) => void;
  onClose: () => void;
}

/** What the engineer sees at a server: its methods on the left, charts of the chosen one on the right. */
export function ServiceScreen({ service, methodId, onSelectMethod, onClose }: ServiceScreenProps) {
  const fetcher = useCallback(() => fetchServiceMethodsHealth({ serviceId: service.id }), [service.id]);
  const { data, error } = usePolling(fetcher, METHODS_INTERVAL_MS);
  const [query, setQuery] = useState("");
  const method = service.methods.find((m) => m.id === methodId);

  return (
    <section className={styles.screen} aria-label={`${service.name} ekranı`} data-detail={method ? "" : undefined}>
      <header className={styles.header}>
        <h2>{service.name}</h2>
        <p>{service.methods.length} method, örnek veri</p>
        <button type="button" onClick={onClose} aria-label="Ekranı kapat">
          ✕
        </button>
      </header>
      <MethodList
        methods={service.methods}
        health={data?.methods ?? []}
        error={error}
        query={query}
        onQueryChange={setQuery}
        selectedId={methodId}
        onSelect={onSelectMethod}
      />
      <div className={styles.detail}>
        {method ? (
          <MethodCharts key={method.id} serviceId={service.id} method={method} onBack={() => onSelectMethod(null)} />
        ) : (
          <p className={styles.empty}>Grafiğini görmek istediğin method&apos;u listeden seç.</p>
        )}
      </div>
    </section>
  );
}
