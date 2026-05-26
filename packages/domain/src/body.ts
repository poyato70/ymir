import type { OrbitalElements } from "./orbital.js";
import type { Vector3 } from "./vector.js";

export type CelestialBodyType = "star" | "planet" | "moon" | "asteroid" | "comet" | "artificial";

export interface CelestialBody {
  readonly id: string;
  readonly name: string;
  readonly type: CelestialBodyType;
  readonly parentId: string | null;
  readonly radiusKm: number;
  readonly massKg: number | null;
  readonly position: Vector3 | null;
  readonly orbitalElements: OrbitalElements | null;
}

export const createCelestialBody = (body: CelestialBody): CelestialBody => body;
