import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icons";

export type CalloutTone = "info" | "success" | "warning" | "error" | "sealed" | "pending";

const TONE_ICON: Record<CalloutTone, IconName> = {
  info: "info",
  success: "check",
  warning: "warning",
  error: "warning",
  sealed: "lock",
  pending: "clock",
};

export function CalloutBanner({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: CalloutTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={`callout callout--${tone}`} role={tone === "error" ? "alert" : "status"}>
      <div className="flex items-start gap-2">
        <Icon name={TONE_ICON[tone]} className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="m-0 font-semibold">{title}</p>
          {children ? <div className="mt-1 text-sm text-[var(--text-secondary)]">{children}</div> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}
