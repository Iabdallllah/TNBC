import { LiveExplorer } from "../components/LiveExplorer";

export function LiveExplorerPage({ blindMode }: { blindMode: boolean }) {
  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Tab 4</p>
        <h1 className="m-0 text-2xl font-semibold">Live Explorer (SMILES / OOD)</h1>
      </section>
      <LiveExplorer blindMode={blindMode} />
    </div>
  );
}
