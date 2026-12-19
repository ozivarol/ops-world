import type { PointerEvent } from "react";
import { niceMax } from "@/lib/chartScale";
import styles from "./TimeSeriesChart.module.css";

const WIDTH = 560;
const HEIGHT = 108;
const PLOT = { left: 54, right: 8, top: 8, bottom: 20 };
const PLOT_WIDTH = WIDTH - PLOT.left - PLOT.right;
const PLOT_HEIGHT = HEIGHT - PLOT.top - PLOT.bottom;

interface TimeSeriesChartProps {
  title: string;
  values: number[];
  labels: string[];
  format: (value: number) => string;
  /** Shared between charts so the crosshair lines up. */
  hoverIndex: number | null;
  onHover: (index: number | null) => void;
}

export function TimeSeriesChart({ title, values, labels, format, hoverIndex, onHover }: TimeSeriesChartProps) {
  const last = values.length - 1;
  const max = niceMax(Math.max(...values));
  const x = (i: number) => PLOT.left + (last === 0 ? 0 : (i / last) * PLOT_WIDTH);
  const y = (value: number) => PLOT.top + PLOT_HEIGHT * (1 - value / max);
  const line = values.map((value, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(value).toFixed(1)}`).join("");
  const baseline = PLOT.top + PLOT_HEIGHT;
  const active = Math.min(hoverIndex ?? last, last);

  const handleMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (((event.clientX - box.left) / box.width) * WIDTH - PLOT.left) / PLOT_WIDTH;
    onHover(Math.round(Math.min(1, Math.max(0, ratio)) * last));
  };

  return (
    <figure className={styles.chart}>
      <figcaption>
        <span>{title}</span>
        <span>
          <b>{format(values[active])}</b> {labels[active]}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${title}, son değer ${format(values[last])}`}
        onPointerMove={handleMove}
        onPointerDown={handleMove}
        onPointerLeave={() => onHover(null)}
      >
        {[0, max / 2, max].map((tick) => (
          <g key={tick}>
            <line className={styles.grid} x1={PLOT.left} x2={WIDTH - PLOT.right} y1={y(tick)} y2={y(tick)} />
            <text x={PLOT.left - 6} y={y(tick)} dy="0.35em" textAnchor="end">
              {format(tick)}
            </text>
          </g>
        ))}
        <text x={PLOT.left} y={HEIGHT - 4}>
          {labels[0]}
        </text>
        <text x={WIDTH - PLOT.right} y={HEIGHT - 4} textAnchor="end">
          {labels[last]}
        </text>
        <path className={styles.area} d={`${line}L${x(last)},${baseline}L${x(0)},${baseline}Z`} />
        <path className={styles.line} d={line} />
        {hoverIndex !== null && (
          <line className={styles.crosshair} x1={x(active)} x2={x(active)} y1={PLOT.top} y2={baseline} />
        )}
        <circle className={styles.dot} cx={x(active)} cy={y(values[active])} r={4} />
      </svg>
    </figure>
  );
}
