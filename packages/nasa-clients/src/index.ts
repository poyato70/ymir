import type { NasaSource, RiskLevel } from "@ymir/domain";

export * from "./errors.js";
export * from "./http.js";
export * from "./cad/index.js";
export * from "./neows/index.js";
export * from "./sbdb/index.js";
export * from "./sentry/index.js";

export type NasaDataSource = {
  readonly id: NasaSource;
  readonly name: "NeoWs" | "CAD" | "Sentry" | "SBDB";
  readonly riskCoverage: RiskLevel;
};

export const NASA_DATA_SOURCES: readonly NasaDataSource[] = [
  {
    id: "neows",
    name: "NeoWs",
    riskCoverage: "low"
  },
  {
    id: "cad",
    name: "CAD",
    riskCoverage: "unknown"
  },
  {
    id: "sentry",
    name: "Sentry",
    riskCoverage: "high"
  },
  {
    id: "sbdb",
    name: "SBDB",
    riskCoverage: "unknown"
  }
];
