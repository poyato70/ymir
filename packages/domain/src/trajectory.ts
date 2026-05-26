import type { Vector3 } from "./vector.js";

export interface TrajectoryPoint {
  readonly time: string;
  readonly position: Vector3;
  readonly distanceAu: number;
}

export interface Trajectory {
  readonly objectId: string;
  readonly points: readonly TrajectoryPoint[];
}
