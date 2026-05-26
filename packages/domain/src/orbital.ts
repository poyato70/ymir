import type { Vector3 } from "./vector.js";

export interface OrbitalElements {
  readonly epoch: string;
  readonly epochJulianDay: number | null;
  readonly semiMajorAxisAu: number;
  readonly eccentricity: number;
  readonly inclinationDeg: number;
  readonly longitudeAscendingNodeDeg: number;
  readonly argumentOfPeriapsisDeg: number;
  readonly meanAnomalyDeg: number;
  readonly orbitalPeriodDays: number | null;
  readonly meanMotionDegPerDay: number | null;
  readonly perihelionDistanceAu: number | null;
  readonly aphelionDistanceAu: number | null;
  readonly source: "sbdb" | "derived";
}

export interface OrbitalState {
  readonly objectId: string;
  readonly epoch: string;
  readonly position: Vector3;
  readonly trueAnomalyDeg: number;
  readonly eccentricAnomalyDeg: number;
  readonly meanAnomalyDeg: number;
  readonly radiusAu: number;
}
