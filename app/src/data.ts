import type { StaticData } from "./types";

const DATA_FILES = {
  overview: "/data/overview.json",
  predictions: "/data/predictions_manifest_view.json",
  statin: "/data/statin_protocols.json",
  restProteins: "/data/rest_proteins.json",
  modelEvaluation: "/data/model_evaluation.json",
  provenance: "/data/provenance.json",
  compounds: "/data/compounds.json",
  wetlab: "/data/wetlab_validation.json",
} as const;

export async function loadStaticData(): Promise<StaticData> {
  const entries = await Promise.all(
    Object.entries(DATA_FILES).map(async ([key, url]) => {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Failed to load ${url} (HTTP ${response.status}).`);
      }
      return [key, await response.json()] as const;
    }),
  );
  return Object.fromEntries(entries) as unknown as StaticData;
}
