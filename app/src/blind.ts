export const HIDDEN_CELL = "[HIDDEN — BLIND_MODE=ON]";

export function isHidden(value: unknown): boolean {
  return value === HIDDEN_CELL;
}

export function hiddenCell<T>(blindMode: boolean, value: T): T | string {
  return blindMode ? HIDDEN_CELL : value;
}

export function siTone(kind: string | null | undefined): string {
  switch (kind) {
    case "lower_bound":
    case "upper_bound":
      return "text-[var(--oi-orange)]";
    case "indeterminate":
      return "text-[var(--text-muted)]";
    case "point":
      return "text-[var(--oi-sky)]";
    default:
      return "text-[var(--text-secondary)]";
  }
}
