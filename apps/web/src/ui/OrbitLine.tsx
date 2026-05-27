import { Line } from "@react-three/drei";
import type { SceneObject } from "@ymir/domain";
import type { JSX } from "react";

import {
  createAsteroidOrbitalElements,
  getOrbitalSpeed,
  propagateAsteroidOrbit
} from "./asteroid-orbit.js";

interface OrbitLineProps {
  readonly isSelected: boolean;
  readonly sceneObject: SceneObject;
}

const MAX_TRAJECTORY_POINTS = 96;
const ORBIT_SAMPLE_COUNT = 128;

const createOrbitPoints = (sceneObject: SceneObject): readonly (readonly [number, number, number])[] => {
  const elements = createAsteroidOrbitalElements(sceneObject);
  const orbitalSpeed = getOrbitalSpeed(elements);
  const stepDays = elements.orbitalPeriod / ORBIT_SAMPLE_COUNT;
  const points: [number, number, number][] = [];

  for (let index = 0; index <= ORBIT_SAMPLE_COUNT; index += 1) {
    const meanAnomaly = elements.meanAnomaly + orbitalSpeed * stepDays * index;
    const position = propagateAsteroidOrbit(elements, meanAnomaly);

    points.push([position.x, position.y, position.z]);
  }

  return points;
};

const createTrajectoryPoints = (
  sceneObject: SceneObject
): readonly (readonly [number, number, number])[] => {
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
  const points = createOrbitPoints(sceneObject);
  const fallbackPoints = points.length > 1 ? points : createTrajectoryPoints(sceneObject);
  const renderPoints = fallbackPoints.length > 1 ? fallbackPoints : null;

  if (renderPoints === null) {
    return null;
  }

  return (
    <Line
      color={isSelected ? "#e0f2fe" : sceneObject.visual.color}
      lineWidth={isSelected ? 1.25 : 0.45}
      opacity={isSelected ? 0.64 : 0.18}
      points={renderPoints}
      transparent
    />
  );
}
