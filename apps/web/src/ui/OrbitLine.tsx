import type { SceneObject } from "@ymir/domain";
import type { JSX } from "react";
import { useMemo } from "react";

import { createAsteroidOrbitPoints } from "./asteroid-orbit.js";
import { OrbitPathLine, type OrbitPoint } from "./OrbitPathLine.js";

interface OrbitLineProps {
  readonly isSelected: boolean;
  readonly sceneObject: SceneObject;
}

const MAX_TRAJECTORY_POINTS = 96;
const ORBIT_SAMPLE_COUNT = 128;

const createTrajectoryPoints = (sceneObject: SceneObject): readonly OrbitPoint[] => {
  const trajectory = sceneObject.trajectory;

  if (trajectory === null || trajectory.points.length < 2) {
    return [];
  }

  const step = Math.max(1, Math.ceil(trajectory.points.length / MAX_TRAJECTORY_POINTS));

  return trajectory.points
    .filter((_, index) => index % step === 0)
    .map((point) => [point.position.x, point.position.y, point.position.z] as const);
};

export function OrbitLine({ isSelected, sceneObject }: OrbitLineProps): JSX.Element | null {
  const points = useMemo(
    () => createAsteroidOrbitPoints(sceneObject, ORBIT_SAMPLE_COUNT),
    [sceneObject]
  );
  const fallbackPoints = points.length > 1 ? points : createTrajectoryPoints(sceneObject);
  const renderPoints = fallbackPoints.length > 1 ? fallbackPoints : null;

  if (renderPoints === null) {
    return null;
  }

  return (
    <OrbitPathLine
      cacheKey={`asteroid:${sceneObject.id}:${sceneObject.neo.orbitalElements?.epoch ?? "derived"}`}
      color={isSelected ? "#e0f2fe" : sceneObject.visual.color}
      opacity={isSelected ? 0.64 : 0.18}
      points={renderPoints}
    />
  );
}
