import { createSceneObject, createSceneResponse } from "@ymir/domain";
import type {
  NeoObject,
  RiskLevel,
  SceneApiStatus,
  SceneObject,
  SceneResponse,
  SceneState,
  VisualConfig,
  Vector3
} from "@ymir/domain";
import { createSceneState } from "@ymir/simulation";
import { generateTrajectory, interpolateTrajectory } from "@ymir/trajectory-engine";
import type { TimeScale } from "@ymir/shared";

export interface SceneBuilderOptions {
  readonly generatedAt?: string;
  readonly apiStatus?: SceneApiStatus;
  readonly includeTrajectories?: boolean;
  readonly maxObjects?: number;
  readonly state?: SceneState;
  readonly timeScale?: number;
  readonly trajectoryPoints?: number;
}

const DEFAULT_GENERATED_AT = "1970-01-01T00:00:00.000Z";
const DEFAULT_API_STATUS: SceneApiStatus = {
  source: "live",
  feedStatus: "ok"
};
const DEFAULT_MAX_OBJECTS = 20;
const DEFAULT_TIME_SCALE = 1;
const MIN_SCENE_DISTANCE_AU = 0.35;
const MAX_SCENE_DISTANCE_AU = 9.5;
const MAX_SOURCE_DISTANCE_AU = 1.25;

const RISK_VISUALS: Record<RiskLevel, Pick<VisualConfig, "color" | "opacity" | "showOrbit">> = {
  unknown: {
    color: "#94a3b8",
    opacity: 0.72,
    showOrbit: true
  },
  low: {
    color: "#38bdf8",
    opacity: 0.82,
    showOrbit: true
  },
  medium: {
    color: "#f59e0b",
    opacity: 0.92,
    showOrbit: true
  },
  high: {
    color: "#ef4444",
    opacity: 1,
    showOrbit: true
  }
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const round = (value: number, precision = 6): number => {
  const factor = 10 ** precision;

  return Math.round(value * factor) / factor;
};

const getProximityAu = (neo: NeoObject): number =>
  neo.distanceAu ?? neo.closeApproach?.distanceAu ?? Number.POSITIVE_INFINITY;

const sortByProximity = (neos: readonly NeoObject[]): readonly NeoObject[] =>
  [...neos].sort((left, right) => {
    const distanceDelta = getProximityAu(left) - getProximityAu(right);

    if (distanceDelta !== 0) {
      return distanceDelta;
    }

    return left.id.localeCompare(right.id);
  });

const hashId = (id: string): number => {
  let hash = 0;

  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }

  return hash;
};

const normalizeDistanceAu = (sourceDistanceAu: number): number => {
  if (!Number.isFinite(sourceDistanceAu)) {
    return MAX_SCENE_DISTANCE_AU;
  }

  const clampedDistance = clamp(sourceDistanceAu, 0, MAX_SOURCE_DISTANCE_AU);
  const normalized = clampedDistance / MAX_SOURCE_DISTANCE_AU;

  return MIN_SCENE_DISTANCE_AU + normalized * (MAX_SCENE_DISTANCE_AU - MIN_SCENE_DISTANCE_AU);
};

const createSimplifiedPosition = (neo: NeoObject): Vector3 => {
  if (neo.position !== null) {
    return neo.position;
  }

  const hash = hashId(neo.id);
  const angle = ((hash % 3600) / 3600) * Math.PI * 2;
  const distance = normalizeDistanceAu(getProximityAu(neo));
  const inclinationSource = neo.orbitalElements?.inclinationDeg ?? hash % 35;
  const inclinationRadians = (clamp(inclinationSource, -35, 35) * Math.PI) / 180;

  return {
    x: round(Math.cos(angle) * distance),
    y: round(Math.sin(angle) * distance),
    z: round(Math.sin(inclinationRadians) * distance * 0.35),
    unit: "au"
  };
};

const createVisualConfig = (neo: NeoObject): VisualConfig => {
  const diameterKm =
    neo.diameter === null ? 0.18 : clamp((neo.diameter.minKm + neo.diameter.maxKm) / 2, 0.05, 25);
  const riskVisual = RISK_VISUALS[neo.risk.level];

  return {
    ...riskVisual,
    radiusKm: round(Math.max(0.08, Math.sqrt(diameterKm)), 4)
  };
};

const toSceneObject = (
  neo: NeoObject,
  state: SceneState,
  options: Pick<SceneBuilderOptions, "includeTrajectories" | "trajectoryPoints">
): SceneObject => {
  const includeTrajectories = options.includeTrajectories ?? true;
  const trajectory = includeTrajectories
    ? generateTrajectory(neo, {
        simulationTime: state.simulationTime,
        points: options.trajectoryPoints ?? 48
      })
    : null;
  const temporalPosition =
    state.mode === "simulation" && trajectory !== null
      ? interpolateTrajectory(trajectory, state.simulationTime).position
      : createSimplifiedPosition(neo);

  return createSceneObject({
    id: neo.id,
    label: neo.name,
    neo,
    position: temporalPosition,
    trajectory,
    visual: createVisualConfig(neo),
    riskLevel: neo.risk.level
  });
};

export const buildSceneResponse = (
  neos: readonly NeoObject[],
  options: SceneBuilderOptions = {}
): SceneResponse => {
  const generatedAt = options.generatedAt ?? DEFAULT_GENERATED_AT;
  const maxObjects = Math.floor(
    clamp(options.maxObjects ?? DEFAULT_MAX_OBJECTS, 0, DEFAULT_MAX_OBJECTS)
  );
  const timeScale = options.timeScale ?? DEFAULT_TIME_SCALE;
  const state = options.state ?? createSceneState({ speedMultiplier: timeScale }, generatedAt);
  const objects = sortByProximity(neos)
    .slice(0, maxObjects)
    .map((neo) => toSceneObject(neo, state, options));

  return createSceneResponse({
    generatedAt,
    timeScale,
    apiStatus: options.apiStatus ?? DEFAULT_API_STATUS,
    state,
    objects,
    bodies: [],
    events: [],
    educationalOverlays: []
  });
};

export const buildSceneObject = (neo: NeoObject, timeScale: TimeScale): SceneObject => {
  const [sceneObject] = buildSceneResponse([neo], { timeScale }).objects;

  if (sceneObject === undefined) {
    throw new Error("Scene object could not be created");
  }

  return sceneObject;
};
