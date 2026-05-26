export type DistanceUnit = "km" | "au";

export interface Vector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly unit: DistanceUnit;
}

export const createVector3 = (vector: Vector3): Vector3 => vector;
