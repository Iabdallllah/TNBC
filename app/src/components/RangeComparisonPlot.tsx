export interface PlotRow {
  id: string;
  label: string;
  prediction: number | null;
  low: number | null;
  high: number | null;
  baseline: number | null;
  wetLab: number | null;
  censored?: boolean;
  maxDose?: number | null;
}

function numericValues(rows: PlotRow[]): number[] {
  const values: number[] = [];
  for (const row of rows) {
    for (const value of [row.prediction, row.low, row.high, row.baseline, row.wetLab, row.maxDose]) {
      if (value != null && Number.isFinite(value)) values.push(value);
    }
  }
  return values;
}

function formatTick(value: number, metric: "AUC" | "IC50"): string {
  if (metric === "IC50") return value.toPrecision(3);
  return value.toFixed(2);
}

export function RangeComparisonPlot({
  rows,
  metric = "AUC",
}: {
  rows: PlotRow[];
  metric?: "AUC" | "IC50";
}) {
  const plottable = rows.filter((row) => row.prediction != null);
  const values = numericValues(plottable);
  if (plottable.length === 0 || values.length === 0) {
    return (
      <div className="callout callout--pending">
        No paired prediction and validation values yet.
      </div>
    );
  }

  const useLog = metric === "IC50" && values.every((value) => value > 0);
  const transformed = values.map((value) => (useLog ? Math.log10(value) : value));
  let min = Math.min(...transformed);
  let max = Math.max(...transformed);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const padding = (max - min) * 0.08;
  min -= padding;
  max += padding;

  const width = 760;
  const rowHeight = 34;
  const margin = { top: 40, right: 24, bottom: 30, left: 170 };
  const plotWidth = width - margin.left - margin.right;
  const height = margin.top + margin.bottom + plottable.length * rowHeight;

  const project = (value: number): number => {
    const scaled = useLog ? Math.log10(value) : value;
    return margin.left + ((scaled - min) / (max - min)) * plotWidth;
  };
  const ticks = Array.from({ length: 5 }, (_, index) => {
    const scaled = min + ((max - min) * index) / 4;
    return useLog ? 10 ** scaled : scaled;
  });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--oi-sky)]" />
          Prediction
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rotate-45 bg-[var(--oi-orange)]" />
          Wet-lab
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 border-l-2 border-dashed border-[var(--oi-gray)]" />
          Baseline
        </span>
        <span className="inline-flex items-center gap-1">
          <span>→</span> Censored (&gt; max dose)
        </span>
        {useLog ? <span>IC50 axis: log10</span> : <span>AUC axis: native linear scale</span>}
      </div>

      <svg
        className="chart-svg mt-2 w-full"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Horizontal dot-and-whisker comparison of predictions, uncertainty, baseline, and wet-lab values"
      >
        <title>Prediction, uncertainty, baseline, and wet-lab comparison</title>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={project(tick)}
              x2={project(tick)}
              y1={margin.top - 8}
              y2={height - margin.bottom}
              stroke="var(--border-subtle)"
              strokeWidth="1"
            />
            <text
              x={project(tick)}
              y={height - margin.bottom + 16}
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="10"
            >
              {formatTick(tick, metric)}
            </text>
          </g>
        ))}
        {plottable.map((row, index) => {
          const y = margin.top + index * rowHeight + rowHeight / 2;
          const prediction = row.prediction as number;
          const low = row.low ?? prediction;
          const high = row.high ?? prediction;
          return (
            <g key={row.id}>
              <text
                x={margin.left - 10}
                y={y + 4}
                textAnchor="end"
                fill="var(--text-secondary)"
                fontSize="11"
              >
                {row.label}
              </text>
              {row.baseline != null ? (
                <line
                  x1={project(row.baseline)}
                  x2={project(row.baseline)}
                  y1={y - 8}
                  y2={y + 8}
                  stroke="var(--oi-gray)"
                  strokeDasharray="3 3"
                  strokeWidth="1.5"
                />
              ) : null}
              <line
                x1={project(low)}
                x2={project(high)}
                y1={y}
                y2={y}
                stroke="var(--oi-sky)"
                strokeWidth="2"
              />
              <line x1={project(low)} x2={project(low)} y1={y - 5} y2={y + 5} stroke="var(--oi-sky)" />
              <line x1={project(high)} x2={project(high)} y1={y - 5} y2={y + 5} stroke="var(--oi-sky)" />
              <circle cx={project(prediction)} cy={y} r="4" fill="var(--oi-sky)" />
              {row.wetLab != null ? (
                <polygon
                  points={`${project(row.wetLab)},${y - 5} ${project(row.wetLab) + 5},${y} ${project(row.wetLab)},${y + 5} ${project(row.wetLab) - 5},${y}`}
                  fill="var(--oi-orange)"
                />
              ) : null}
              {row.censored && row.maxDose != null ? (
                <g>
                  <line
                    x1={project(row.maxDose)}
                    x2={project(row.maxDose) + 12}
                    y1={y + 12}
                    y2={y + 12}
                    stroke="var(--oi-gray)"
                    strokeWidth="1.5"
                  />
                  <polygon
                    points={`${project(row.maxDose) + 12},${y + 9} ${project(row.maxDose) + 17},${y + 12} ${project(row.maxDose) + 12},${y + 15}`}
                    fill="var(--oi-gray)"
                  />
                </g>
              ) : null}
            </g>
          );
        })}
      </svg>

      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-[var(--oi-sky)]">
          Accessible table equivalent
        </summary>
        <div className="table-wrap mt-2">
          <table className="data-table">
            <caption>Comparison values shown in the chart</caption>
            <thead>
              <tr>
                <th scope="col">Row</th>
                <th scope="col">Prediction</th>
                <th scope="col">Uncertainty</th>
                <th scope="col">Baseline</th>
                <th scope="col">Wet-lab</th>
                <th scope="col">Censored</th>
              </tr>
            </thead>
            <tbody>
              {plottable.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.label}</th>
                  <td className="numeric">{row.prediction?.toPrecision(4) ?? "N/A"}</td>
                  <td className="numeric">
                    {row.low != null && row.high != null
                      ? `[${row.low.toPrecision(4)}, ${row.high.toPrecision(4)}]`
                      : "N/A"}
                  </td>
                  <td className="numeric">{row.baseline?.toPrecision(4) ?? "N/A"}</td>
                  <td className="numeric">{row.wetLab?.toPrecision(4) ?? "Pending"}</td>
                  <td>{row.censored ? `> ${row.maxDose ?? "max dose"}` : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
