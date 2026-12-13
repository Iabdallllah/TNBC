import type { StatinPayload, WetlabValidation } from "../types";
import { CalloutBanner } from "../components/CalloutBanner";
import { FormulaSandbox } from "../components/FormulaSandbox";
import { MetricCard } from "../components/MetricCard";
import { MetricExplainer } from "../components/MetricExplainer";
import { StatinTimeline } from "../components/StatinTimeline";
import { StatusBadge } from "../components/StatusBadge";
import { WetlabPanel } from "../components/WetlabPanel";

export function StatinCombinations({
  payload,
  wetlab,
}: {
  payload: StatinPayload;
  wetlab: WetlabValidation;
}) {
  const combinations = payload.protocols.filter(
    (protocol) => protocol.type === "simultaneous_combo",
  );
  const statinProtocol = payload.protocols.find(
    (protocol) => protocol.type === "sequential_statin_pretreatment",
  );
  const rescueProtocols = payload.protocols.filter(
    (protocol) => protocol.type === "rescue_control",
  );

  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Tab 2</p>
        <h1 className="m-0 text-2xl font-semibold">Statin Pre-treatment &amp; Combinations</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          Sequential sensitizer protocol, ratio metrics, rescue controls, and combination
          arithmetic. Numeric effect cells remain pending until wet-lab data arrives.
        </p>
      </section>

      <section className="border-t border-[var(--border-subtle)] pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title m-0 text-lg">Sequential pre-treatment schematic</h2>
          <StatusBadge status="pending" detail="statin timing TBD" />
        </div>
        <StatinTimeline steps={payload.timeline_template.steps} />
        {statinProtocol ? (
          <p className="m-0 mt-3 text-xs text-[var(--text-muted)]">
            Protocol <span className="mono">{statinProtocol.protocol_id}</span> ·{" "}
            {statinProtocol.name} · statin{" "}
            <span className="mono">{statinProtocol.statin_id ?? "TBD"}</span> · pre-treatment
            hours{" "}
            <span className="mono">{statinProtocol.statin_pretreatment_hours ?? "TBD"}</span>
          </p>
        ) : null}
      </section>

      <section className="border-t border-[var(--border-subtle)] pt-4">
        <h2 className="section-title text-lg">Effect metrics</h2>
        <div className="metric-grid">
          <MetricCard
            label="IC50 Shift"
            value={null}
            direction="IC50 with statin vs IC50 alone; fold change shown when both are observed."
          />
          <MetricCard
            label="DRI"
            value={null}
            direction="DRI > 1 indicates sensitization."
          />
          <MetricCard
            label="Bliss"
            value={null}
            direction="Observed effect minus expected additive effect; exploratory."
          />
          <MetricCard
            label="SI"
            value={null}
            direction="SI > 1 indicates selectivity toward TNBC; censored values render as bounds."
          />
        </div>
        <div className="mt-2 grid gap-1 md:grid-cols-3">
          <MetricExplainer term="DRI" short="dose reduction index">
            Fold-reduction in ferroptosis-drug IC50 after statin pre-treatment:
            <span className="mono"> IC50_alone / IC50_with_statin</span>. DRI &gt; 1 indicates
            statin sensitization.
          </MetricExplainer>
          <MetricExplainer term="SI" short="selectivity index">
            Ratio of normal-cell IC50 (MCF10A) to TNBC-cell IC50:
            <span className="mono"> IC50_MCF10A / IC50_TNBC</span>. SI &gt; 1 indicates
            preferential toxicity toward TNBC over normal breast cells. Censored values render
            as <span className="mono">SI ≥ X</span>, <span className="mono">SI ≤ X</span>, or{" "}
            <span className="mono">SI Indeterminate</span>.
          </MetricExplainer>
          <MetricExplainer term="Bliss" short="combination reference">
            Expected additive inhibition effect <span className="mono">E_A + E_B − E_A·E_B</span>.
            The delta is exploratory and is not a clinical claim.
          </MetricExplainer>
        </div>
      </section>

      <FormulaSandbox />

      <section className="border-t border-[var(--border-subtle)] pt-4">
        <WetlabPanel wetlab={wetlab} title="Wet-lab DRI / SI analytics" compact />
      </section>

      <section className="border-t border-[var(--border-subtle)] pt-4">
        <h2 className="section-title text-lg">Rescue control panel</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {rescueProtocols.length === 0 ? (
            <p className="m-0 text-sm text-[var(--text-muted)]">No rescue protocols registered.</p>
          ) : (
            rescueProtocols.map((protocol) => (
              <article key={protocol.protocol_id} className="border-t border-[var(--border-subtle)] pt-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="m-0 text-sm font-semibold">
                    {protocol.rescue_agent_ids.join(", ")}
                  </h3>
                  <StatusBadge status="pending" />
                </div>
                <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
                  {protocol.name} · {protocol.readout}
                </p>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="border-t border-[var(--border-subtle)] pt-4">
        <h2 className="section-title text-lg">Combination matrix</h2>
        <div className="table-wrap">
          <table className="data-table">
            <caption>Defined combinations. No effect values are fabricated.</caption>
            <thead>
              <tr>
                <th scope="col">Protocol</th>
                <th scope="col">Components</th>
                <th scope="col">Readout</th>
                <th scope="col">Effect</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {combinations.map((protocol) => (
                <tr key={protocol.protocol_id}>
                  <th scope="row">{protocol.name}</th>
                  <td className="mono">{protocol.component_ids.join(" + ")}</td>
                  <td>{protocol.readout}</td>
                  <td>Protocol defined; wet-lab result pending.</td>
                  <td>
                    <StatusBadge status="pending" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CalloutBanner tone="warning" title="No clinical interpretation">
        Combination and statin effects are exploratory preclinical hypotheses. Do not
        interpret them as treatment recommendations.
      </CalloutBanner>
    </div>
  );
}
