import type { OrbitalState } from "./orbital.js";
import type { Vector3 } from "./vector.js";

export interface EphemerisPoint {
  readonly time: string;
  readonly position: Vector3;
  readonly orbitalState: OrbitalState;
}

export interface EphemerisResponse {
  readonly generatedAt: string;
  readonly objectId: string;
  readonly label: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly stepHours: number;
  readonly points: readonly EphemerisPoint[];
}
