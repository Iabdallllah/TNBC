import type { ReactNode } from "react";

export type IconName =
  | "lock"
  | "unlock"
  | "check"
  | "x"
  | "warning"
  | "clock"
  | "eye"
  | "split"
  | "seal"
  | "info"
  | "note"
  | "arrow-up"
  | "arrow-down"
  | "copy"
  | "download"
  | "search"
  | "chevron"
  | "external"
  | "dot";

const paths: Record<IconName, ReactNode> = {
  lock: (
    <>
      <rect x="3" y="7" width="10" height="7" rx="1" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" />
    </>
  ),
  unlock: (
    <>
      <rect x="3" y="7" width="10" height="7" rx="1" />
      <path d="M5 7V5a3 3 0 0 1 5.5-1.7" />
    </>
  ),
  check: <path d="M3 8.5 6.5 12 13 4.5" />,
  x: <path d="M4 4l8 8M12 4l-8 8" />,
  warning: (
    <>
      <path d="M8 2 14 13H2L8 2Z" />
      <path d="M8 6v4" />
      <path d="M8 11.5v.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 4.5V8l2.5 1.5" />
    </>
  ),
  eye: (
    <>
      <path d="M1.5 8s2.5-4 6.5-4 6.5 4 6.5 4-2.5 4-6.5 4S1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="2" />
    </>
  ),
  split: (
    <>
      <path d="M3 3v3c0 2 2 3 5 3s5 1 5 3v1" />
      <path d="M3 13v-2c0-1.5 1-2.5 3-3" />
      <path d="M13 3v2c0 1.5-1 2.5-3 3" />
    </>
  ),
  seal: (
    <>
      <circle cx="8" cy="8" r="5" />
      <path d="m6 8 1.5 1.5L10.5 6" />
    </>
  ),
  info: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 7v4" />
      <path d="M8 4.5v.5" />
    </>
  ),
  note: (
    <>
      <path d="M3 2h7l3 3v9H3V2Z" />
      <path d="M10 2v3h3" />
      <path d="M5 8h6M5 11h4" />
    </>
  ),
  "arrow-up": <path d="M8 13V3M4 7l4-4 4 4" />,
  "arrow-down": <path d="M8 3v10M4 9l4 4 4-4" />,
  copy: (
    <>
      <rect x="5" y="5" width="8" height="8" rx="1" />
      <path d="M3 10V3h7" />
    </>
  ),
  download: (
    <>
      <path d="M8 2v8" />
      <path d="M4.5 7 8 10.5 11.5 7" />
      <path d="M3 13h10" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4" />
      <path d="m10 10 4 4" />
    </>
  ),
  chevron: <path d="m5 6 3 3 3-3" />,
  external: (
    <>
      <path d="M6 3H3v10h10v-3" />
      <path d="M9 3h4v4" />
      <path d="M13 3 7 9" />
    </>
  ),
  dot: (
    <>
      <circle cx="8" cy="8" r="5.5" opacity="0.35" />
      <circle cx="8" cy="8" r="2.5" />
    </>
  ),
};

export function Icon({
  name,
  className = "",
  title,
}: {
  name: IconName;
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title ? <title>{title}</title> : null}
      {paths[name]}
    </svg>
  );
}
