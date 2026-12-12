import { useMemo, useState } from "react";
import { computeDri, computeSi } from "../sandbox";
import { StatusBadge } from "./StatusBadge";

function numeric(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function FormulaSandbox() {
  const [alone, setAlone] = useState("10");
  const [withStatin, setWithStatin] = useState("5");
  const [control, setControl] = useState("10");
  const [tnbc, setTnbc] = useState("5");
  const [controlMax, setControlMax] = useState("20");
  const [tnbcMax, setTnbcMax] = useState("20");
  const [aloneCensored, setAloneCensored] = useState(false);
  const [statinCensored, setStatinCensored] = useState(false);
  const [controlCensored, setControlCensored] = useState(false);
  const [tnbcCensored, setTnbcCensored] = useState(false);

  const dri = useMemo(
    () => computeDri(numeric(alone), numeric(withStatin), aloneCensored, statinCensored),
    [alone, withStatin, aloneCensored, statinCensored],
  );
  const si = useMemo(
    () =>
      computeSi(
        numeric(control),
        numeric(tnbc),
        controlCensored,
        tnbcCensored,
        numeric(controlMax),
        numeric(tnbcMax),
      ),
    [control, tnbc, controlCensored, tnbcCensored, controlMax, tnbcMax],
  );

  return (
    <section className="card card-pad" aria-labelledby="formula-sandbox-title">
      <h3 id="formula-sandbox-title" className="m-0 text-base font-semibold">
        Interactive Formula Sandbox
      </h3>
      <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
        Illustrative only, not experimental data. Enter values to see the exact DRI and
        censored-SI rules.
      </p>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <fieldset className="rounded border border-[var(--border-subtle)] p-3">
          <legend className="px-1 text-sm font-semibold">DRI inputs</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs">
              IC50 alone (µM)
              <input
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                type="number"
                min="0"
                step="any"
                value={alone}
                onChange={(event) => setAlone(event.target.value)}
              />
            </label>
            <label className="text-xs">
              IC50 with statin (µM)
              <input
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                type="number"
                min="0"
                step="any"
                value={withStatin}
                onChange={(event) => setWithStatin(event.target.value)}
              />
            </label>
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-xs">
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={aloneCensored}
                onChange={(event) => setAloneCensored(event.target.checked)}
              />
              alone &gt; max dose
            </label>
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={statinCensored}
                onChange={(event) => setStatinCensored(event.target.checked)}
              />
              statin &gt; max dose
            </label>
          </div>
        </fieldset>

        <fieldset className="rounded border border-[var(--border-subtle)] p-3">
          <legend className="px-1 text-sm font-semibold">SI inputs</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs">
              IC50 control (µM)
              <input
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                type="number"
                min="0"
                step="any"
                value={control}
                onChange={(event) => setControl(event.target.value)}
              />
            </label>
            <label className="text-xs">
              IC50 TNBC (µM)
              <input
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                type="number"
                min="0"
                step="any"
                value={tnbc}
                onChange={(event) => setTnbc(event.target.value)}
              />
            </label>
            <label className="text-xs">
              Control max dose (µM)
              <input
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                type="number"
                min="0"
                step="any"
                value={controlMax}
                onChange={(event) => setControlMax(event.target.value)}
              />
            </label>
            <label className="text-xs">
              TNBC max dose (µM)
              <input
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                type="number"
                min="0"
                step="any"
                value={tnbcMax}
                onChange={(event) => setTnbcMax(event.target.value)}
              />
            </label>
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-xs">
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={controlCensored}
                onChange={(event) => setControlCensored(event.target.checked)}
              />
              control &gt; max dose
            </label>
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={tnbcCensored}
                onChange={(event) => setTnbcCensored(event.target.checked)}
              />
              TNBC &gt; max dose
            </label>
          </div>
        </fieldset>
      </div>

      <div className="metric-grid mt-3">
        <article className="metric-card">
          <div className="flex items-center justify-between gap-2">
            <h4 className="m-0 text-sm font-semibold">DRI</h4>
            <StatusBadge status={dri.kind === "point" ? "info" : "pending"} />
          </div>
          <p className="mono m-0 mt-2 text-lg font-semibold">{dri.display}</p>
          <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">{dri.reason}</p>
        </article>
        <article className="metric-card">
          <div className="flex items-center justify-between gap-2">
            <h4 className="m-0 text-sm font-semibold">SI</h4>
            <StatusBadge
              status={
                si.kind === "point"
                  ? "info"
                  : si.kind === "indeterminate"
                    ? "pending"
                    : "warning"
              }
            />
          </div>
          <p className="mono m-0 mt-2 text-lg font-semibold">{si.display}</p>
          <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">{si.reason}</p>
        </article>
      </div>
    </section>
  );
}
