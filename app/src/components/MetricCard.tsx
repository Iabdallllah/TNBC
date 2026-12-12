import { StatusBadge, type BadgeStatus } from "./StatusBadge";

export function MetricCard({
  label,
  value,
  unit,
  direction,
  status,
  detail,
}: {
  label: string;
  value: string | number | null;
  unit?: string;
  direction?: string;
  status?: BadgeStatus;
  detail?: string;
}) {
  const pending = value == null;
  return (
    <article className="metric-card">
      <div className="flex items-start justify-between gap-2">
        <h3 className="m-0 text-sm font-semibold">{label}</h3>
        {status ? <StatusBadge status={status} /> : pending ? <StatusBadge status="pending" /> : null}
      </div>
      <p className="mono mt-2 mb-0 text-2xl font-semibold">
        {pending ? "Pending" : `${value}${unit ? ` ${unit}` : ""}`}
      </p>
      {direction ? (
        <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">{direction}</p>
      ) : null}
      {detail ? <p className="m-0 mt-1 text-xs">{detail}</p> : null}
    </article>
  );
}
