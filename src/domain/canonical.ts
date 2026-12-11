function formatSix(value: number): string {
  if (!Number.isFinite(value)) throw new Error("canonical JSON does not support NaN or Infinity");
  const rounded = Math.round((Math.abs(value) + Number.EPSILON) * 1e6) / 1e6;
  return `${value < 0 ? "-" : ""}${rounded.toFixed(6)}`;
}

function normalise(value: unknown): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return formatSix(value);
  if (Array.isArray(value)) return value.map((item) => normalise(item));
  if (typeof value === "object") {
    const source = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) result[key] = normalise(source[key]);
    return result;
  }
  throw new TypeError(`unsupported canonical JSON type: ${typeof value}`);
}

export function canonicalJson(payload: unknown): string {
  return JSON.stringify(normalise(payload));
}
