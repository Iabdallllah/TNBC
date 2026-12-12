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
  return (
    <nav className="tab-bar no-print" aria-label="Main tabs">
      <div className="tab-inner">
        {TABS.map((tab) => (
          <a
            key={tab.id}
            className="tab"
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
