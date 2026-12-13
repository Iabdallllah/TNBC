import { Icon, type IconName } from "./Icons";

export type BadgeStatus =
  | "seen"
  | "held-out"
  | "prospective"
  | "ood"
  | "censored"
  | "pending"
  | "high-variance"
  | "rescue-failed"
  | "revision"
  | "sealed"
  | "pass"
  | "fail"
  | "warning"
  | "info"
  | "reported"
  | "not-listed"
  | "contradicts"
  | "awaiting-extract"
  | "done"
  | "active"
  | "gated"
  | "unverified"
  | "revealed";

interface BadgeConfig {
  label: string;
  icon: IconName;
  color: string;
  srText: string;
}

export const BADGE_CONFIG: Record<BadgeStatus, BadgeConfig> = {
  seen: {
    label: "Seen",
    icon: "eye",
    color: "var(--oi-sky)",
    srText: "In-training compound or cell line; seen by the model",
  },
  "held-out": {
    label: "Held-out",
    icon: "split",
    color: "var(--oi-purple)",
    srText: "Held-out; not used in training",
  },
  prospective: {
    label: "Prospective",
    icon: "seal",
    color: "var(--oi-orange)",
    srText: "Prospective; sealed before the wet-lab result",
  },
  ood: {
    label: "OOD",
    icon: "warning",
    color: "var(--oi-vermillion)",
    srText: "Out of distribution; unseen chemistry",
  },
  censored: {
    label: "Censored",
    icon: "arrow-down",
    color: "var(--oi-gray)",
    srText: "Right-censored above the maximum dose",
  },
  pending: {
    label: "Pending",
    icon: "clock",
    color: "var(--oi-gray)",
    srText: "Wet-lab result pending",
  },
  "high-variance": {
    label: "High variance",
    icon: "warning",
    color: "var(--oi-orange)",
    srText: "Coefficient of variation above 20 percent",
  },
  "rescue-failed": {
    label: "Rescue failed",
    icon: "warning",
    color: "var(--oi-vermillion)",
    srText: "Rescue control failed; mechanism unconfirmed",
  },
  revision: {
    label: "Revision",
    icon: "note",
    color: "var(--oi-blue)",
    srText: "Revision note attached to this record",
  },
  sealed: {
    label: "Sealed",
    icon: "lock",
    color: "var(--oi-purple)",
    srText: "Sealed prediction; value hidden during blind mode",
  },
  pass: {
    label: "PASS",
    icon: "check",
    color: "var(--oi-green)",
    srText: "Check passed",
  },
  fail: {
    label: "FAIL",
    icon: "x",
    color: "var(--oi-vermillion)",
    srText: "Check failed",
  },
  warning: {
    label: "WARNING",
    icon: "warning",
    color: "var(--oi-orange)",
    srText: "Warning",
  },
  info: {
    label: "INFO",
    icon: "info",
    color: "var(--oi-sky)",
    srText: "Information",
  },
  reported: {
    label: "Reported",
    icon: "check",
    color: "var(--oi-green)",
    srText: "Reported by this source",
  },
  "not-listed": {
    label: "Not listed",
    icon: "clock",
    color: "var(--oi-gray)",
    srText: "Not listed by this source",
  },
  contradicts: {
    label: "Contradicts",
    icon: "warning",
    color: "var(--oi-vermillion)",
    srText: "This source contradicts another source",
  },
  "awaiting-extract": {
    label: "Awaiting extract",
    icon: "clock",
    color: "var(--oi-gray)",
    srText: "Source extract not yet curated",
  },
  done: {
    label: "Done",
    icon: "check",
    color: "var(--oi-green)",
    srText: "Study step complete",
  },
  active: {
    label: "Active",
    icon: "dot",
    color: "var(--oi-sky)",
    srText: "Study step in progress",
  },
  gated: {
    label: "Gated",
    icon: "lock",
    color: "var(--oi-purple)",
    srText: "Study step not yet unlocked",
  },
  unverified: {
    label: "Unverified",
    icon: "warning",
    color: "var(--oi-vermillion)",
    srText: "State could not be verified against the manifest",
  },
  revealed: {
    label: "Revealed",
    icon: "unlock",
    color: "var(--oi-green)",
    srText: "Revealed after verified commitment",
  },
};

export function StatusBadge({
  status,
  detail,
}: {
  status: BadgeStatus;
  detail?: string;
}) {
  const config = BADGE_CONFIG[status];
  return (
    <span
      className="badge"
      style={{ color: config.color, borderColor: config.color }}
      title={config.srText}
    >
      <Icon name={config.icon} />
      <span>{config.label}</span>
      {detail ? <span className="muted">· {detail}</span> : null}
    </span>
  );
}
