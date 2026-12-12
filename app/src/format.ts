export function formatNumber(value: number | null | undefined, digits = 3): string {
  if (value == null || !Number.isFinite(value)) return "Not available";
  if (value === 0) return "0";
  const absolute = Math.abs(value);
  if (absolute >= 1e-3 && absolute < 1e4) {
    return Number(value.toPrecision(digits)).toString();
  }
  return value.toExponential(digits - 1).replace("e+", "e");
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "Not available";
  return `${value.toFixed(digits)}%`;
}

export function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown): string => {
    const text = value == null ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => escape(row[header])).join(",")),
  ].join("\n");
}

export function toJson(rows: unknown): string {
  return `${JSON.stringify(rows, null, 2)}\n`;
}

export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function copyText(text: string): Promise<void> {
  if (!navigator.clipboard?.writeText) {
    throw new Error("Clipboard is unavailable in this browser.");
  }
  await navigator.clipboard.writeText(text);
}

export function shortHash(value: string | null | undefined, length = 12): string {
  if (!value) return "TBD";
  return value.length <= length ? value : `${value.slice(0, length)}…`;
}

export function utcDisplay(value: string | null | undefined): string {
  if (!value || value === "TBD") return "TBD";
  return value.replace("T", " ").replace("Z", " UTC");
}
