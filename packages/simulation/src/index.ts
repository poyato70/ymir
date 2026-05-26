import type { RiskLevel, SceneSortMode, SceneState, SimulationMode } from "@ymir/domain";

export interface SceneStateInput {
  readonly mode?: SimulationMode;
  readonly simulationTime?: string;
  readonly selectedObjectId?: string | null;
  readonly speedMultiplier?: number;
  readonly showOrbits?: boolean;
  readonly riskFilter?: readonly RiskLevel[];
  readonly maxDistanceAu?: number | null;
  readonly searchQuery?: string;
  readonly sortBy?: SceneSortMode;
}

const DEFAULT_SPEED_MULTIPLIER = 1;
const HOUR_MS = 60 * 60 * 1_000;

const parseTimeMs = (time: string): number => {
  const parsed = Date.parse(time);

  return Number.isFinite(parsed) ? parsed : Date.now();
};

const toPositiveNumber = (value: number | undefined, fallback: number): number => {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return fallback;
  }

  return value;
};

export const createSceneState = (
  input: SceneStateInput = {},
  now: string = new Date().toISOString()
): SceneState => ({
  mode: input.mode ?? "realtime",
  simulationTime: input.simulationTime ?? now,
  selectedObjectId: input.selectedObjectId ?? null,
  speedMultiplier: toPositiveNumber(input.speedMultiplier, DEFAULT_SPEED_MULTIPLIER),
  showOrbits: input.showOrbits ?? true,
  riskFilter: input.riskFilter ?? [],
  maxDistanceAu: input.maxDistanceAu ?? null,
  searchQuery: input.searchQuery ?? "",
  sortBy: input.sortBy ?? "proximity"
});

export const advanceSceneState = (state: SceneState, elapsedMs: number): SceneState => ({
  ...state,
  mode: "simulation",
  simulationTime: new Date(
    parseTimeMs(state.simulationTime) + elapsedMs * state.speedMultiplier
  ).toISOString()
});

export const setSceneStateTimeOffset = (
  state: SceneState,
  centerTime: string,
  offsetHours: number
): SceneState => ({
  ...state,
  mode: "simulation",
  simulationTime: new Date(parseTimeMs(centerTime) + offsetHours * HOUR_MS).toISOString()
});
