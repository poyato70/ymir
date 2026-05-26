import type { RiskLevel } from "./neo.js";

export type SimulationMode = "realtime" | "simulation";

export type SceneSortMode = "proximity" | "risk" | "name";

export interface SceneState {
  readonly mode: SimulationMode;
  readonly simulationTime: string;
  readonly selectedObjectId: string | null;
  readonly speedMultiplier: number;
  readonly showOrbits: boolean;
  readonly riskFilter: readonly RiskLevel[];
  readonly maxDistanceAu: number | null;
  readonly searchQuery: string;
  readonly sortBy: SceneSortMode;
}
