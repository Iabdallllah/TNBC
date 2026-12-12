import { useEffect, useRef, useState } from "react";
import type { TabId } from "../types";
import { hrefForTab } from "../navigation";
import { Icon, type IconName } from "./Icons";

const TABS: Array<{ id: TabId; label: string; icon: IconName }> = [
  { id: "predictions", label: "Sealed Predictions & Validation", icon: "seal" },
  { id: "statin", label: "Statin Pre-treatment & Combinations", icon: "clock" },
  { id: "proteins", label: "Rest Proteins & Repurposing", icon: "note" },
  { id: "explorer", label: "Live Explorer (SMILES / OOD)", icon: "search" },
];

export function Tabs({
  activeTab,
  onNavigate,
}: {
  activeTab: TabId | null;
  onNavigate: (search: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, visible: false });

  useEffect(() => {
    const update = () => {
      const container = containerRef.current;
      if (!container || !activeTab) {
        setIndicator((current) => ({ ...current, visible: false }));
        return;
      }
      const active = container.querySelector<HTMLElement>(`[data-tab="${activeTab}"]`);
      if (!active) {
        setIndicator((current) => ({ ...current, visible: false }));
        return;
      }
      setIndicator({
        left: active.offsetLeft,
        width: active.offsetWidth,
        visible: true,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [activeTab]);

  return (
    <nav className="tab-bar no-print" aria-label="Main tabs">
      <div className="tab-inner" ref={containerRef}>
        <span
          className="tab-indicator"
          data-testid="tab-indicator"
          aria-hidden="true"
          style={{
            left: indicator.left,
            width: indicator.width,
            opacity: indicator.visible ? 1 : 0,
          }}
        />
        {TABS.map((tab) => (
          <a
            key={tab.id}
            className="tab"
            data-tab={tab.id}
            href={hrefForTab(tab.id)}
            aria-current={activeTab === tab.id ? "page" : undefined}
            onClick={(event) => {
              event.preventDefault();
              onNavigate(hrefForTab(tab.id));
            }}
          >
            <Icon name={tab.icon} />
            {tab.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
