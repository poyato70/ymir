import type { NeoObject, RiskLevel } from "./neo.js";
import type { CelestialBody } from "./body.js";
import type { EducationalOverlay } from "./education.js";
import type { SimulationEvent } from "./events.js";
import type { SceneState } from "./simulation.js";
import type { Trajectory } from "./trajectory.js";
import type { Vector3 } from "./vector.js";

export interface VisualConfig {
  readonly color: string;
  readonly radiusKm: number;
  readonly opacity: number;
  readonly showOrbit: boolean;
}

export interface SceneObject {
  readonly id: string;
  readonly label: string;
  readonly neo: NeoObject;
  readonly position: Vector3;
  readonly trajectory: Trajectory | null;
  readonly visual: VisualConfig;
  readonly riskLevel: RiskLevel;
}

export type SceneApiSource = "live" | "cache" | "snapshot";

export type SceneApiFeedStatus = "ok" | "timeout" | "error" | "empty";

export interface SceneApiStatus {
  readonly source: SceneApiSource;
  readonly feedStatus: SceneApiFeedStatus;
}

export interface SceneResponse {
  readonly generatedAt: string;
  readonly timeScale: number;
  readonly apiStatus: SceneApiStatus;
  readonly state: SceneState;
  readonly objects: readonly SceneObject[];
  readonly bodies: readonly CelestialBody[];
  readonly events: readonly SimulationEvent[];
  readonly educationalOverlays: readonly EducationalOverlay[];
}

export const createSceneObject = (sceneObject: SceneObject): SceneObject => sceneObject;

export const createSceneResponse = (response: SceneResponse): SceneResponse => response;
