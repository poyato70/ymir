import type { Vector3 } from "./vector.js";
import type { OrbitalElements } from "./orbital.js";

export type RiskLevel = "unknown" | "low" | "medium" | "high";

export type NasaSource = "neows" | "cad" | "sentry" | "sbdb" | "scout";

export interface DiameterRange {
  readonly minKm: number;
  readonly maxKm: number;
}

export interface CloseApproach {
  readonly date: string;
  readonly distanceAu: number;
  readonly velocityKmPerSecond: number;
}

export interface RiskAssessment {
  readonly level: RiskLevel;
  readonly impactProbability: number | null;
  readonly source: NasaSource | null;
}

export interface NeoObject {
  readonly id: string;
  readonly name: string;
  readonly designation: string | null;
  readonly sourceIds: Partial<Record<NasaSource, string>>;
  readonly diameter: DiameterRange | null;
  readonly velocityKmPerSecond: number | null;
  readonly distanceAu: number | null;
  readonly closeApproach: CloseApproach | null;
  readonly risk: RiskAssessment;
  readonly orbitalElements: OrbitalElements | null;
  readonly position: Vector3 | null;
}

export const createNeoObject = (neo: NeoObject): NeoObject => neo;
