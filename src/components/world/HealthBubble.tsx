import { Html } from "@react-three/drei";
import { STATUS_UI } from "@/lib/health";
import type { HealthSummary } from "@/types/metrics";
import styles from "./HealthBubble.module.css";

const percent = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("tr-TR");

interface HealthBubbleProps {
  name: string;
  health: HealthSummary | undefined;
  /** Height of the tip of the bubble above its parent. */
  y?: number;
}

export function HealthBubble({ name, health, y = 2.55 }: HealthBubbleProps) {
  return (
    <Html position={[0, y, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <div className={styles.bubble} role="status">
        <div className={styles.name}>{name}</div>
        {health ? (
          <>
            <dl className={styles.rates}>
              <div>
                <dt>Success</dt>
                <dd>%{percent.format(health.successRate)}</dd>
              </div>
              <div>
                <dt>Error</dt>
                <dd>%{percent.format(health.errorRate)}</dd>
              </div>
            </dl>
            <div className={styles.footer}>
              <span className={styles.status}>
                <i style={{ background: STATUS_UI[health.status].color }}>{STATUS_UI[health.status].icon}</i>
                {STATUS_UI[health.status].label}
              </span>
              <span>{integer.format(health.requestsPerMinute)} istek/dk</span>
            </div>
          </>
        ) : (
          <div className={styles.footer}>Ölçüm bekleniyor…</div>
        )}
      </div>
    </Html>
  );
}
